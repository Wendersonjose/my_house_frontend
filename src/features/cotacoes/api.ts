import "server-only";

import type { Acesso } from "@/features/financas/api";
import { invalidResponseError } from "@/lib/api/errors";
import type { JsonValue } from "@/lib/api/json";
import { apiPath, springRequest, type ApiResult } from "@/lib/api/spring-client";

import { parseCotacao, parseCotacoes, parseFornecedor, parseFornecedores, type EsperadoItem } from "./parse";
import type { Cotacao, CotacaoResumo, Fornecedor } from "./types";

/**
 * Integração server-side com o CotacaoController
 * (/familias/{familiaId}/manutencoes/{manutencaoId}/cotacoes) e o
 * FornecedorController (/familias/{familiaId}/fornecedores). A família vem
 * do servidor; o Spring confere o vínculo (403) e o pertencimento (404).
 * Cada chamada é uma requisição independente: não há transação entre elas.
 */

type Metodo = "GET" | "POST" | "PUT" | "DELETE";

async function chamar<T>(a: Acesso, method: Metodo, path: string, parse: (d: JsonValue | undefined) => T | null, body?: unknown): Promise<ApiResult<T>> {
  const result = await springRequest({ method, path, accessToken: a.accessToken, body });
  if (!result.ok) return result;
  const data = parse(result.data);
  if (data === null) return { ok: false, error: invalidResponseError(result.status) };
  return { ok: true, data, status: result.status };
}

const base = (a: Acesso, m: string) => apiPath`/familias/${a.familiaId}/manutencoes/${m}/cotacoes`;
const uma = (a: Acesso, m: string, c: string) => apiPath`/familias/${a.familiaId}/manutencoes/${m}/cotacoes/${c}`;
/**
 * Leitura do detalhe. `c` = cotação pedida: a resposta precisa ter o mesmo
 * id (só o cadastro passa `null`, porque o id é gerado pela API).
 */
const detalhe = (a: Acesso, m: string, c: string | null, item: EsperadoItem | null = null) => (d: JsonValue | undefined) =>
  parseCotacao(d, a.familiaId, m, c, item);

/** GET: cotações da manutenção (dataCotacao desc). 404 se a manutenção não for da família. */
export const listarCotacoes = (a: Acesso, m: string): Promise<ApiResult<CotacaoResumo[]>> =>
  chamar(a, "GET", base(a, m), (d) => parseCotacoes(d, m));

export const buscarCotacao = (a: Acesso, m: string, c: string): Promise<ApiResult<Cotacao>> => chamar(a, "GET", uma(a, m, c), detalhe(a, m, c));

/** POST (201). 404 se fornecedor/manutenção não forem da família; 409 se a manutenção estiver finalizada. */
export const cadastrarCotacao = (a: Acesso, m: string, body: unknown): Promise<ApiResult<Cotacao>> =>
  chamar(a, "POST", base(a, m), detalhe(a, m, null), body);

/** PUT (número, data, observação). 409 se a manutenção estiver finalizada. */
export const atualizarCotacao = (a: Acesso, m: string, c: string, body: unknown): Promise<ApiResult<Cotacao>> =>
  chamar(a, "PUT", uma(a, m, c), detalhe(a, m, c), body);

/** POST …/itens (201): devolve a cotação inteira com o total recalculado. */
export const adicionarItem = (a: Acesso, m: string, c: string, body: unknown): Promise<ApiResult<Cotacao>> =>
  chamar(a, "POST", `${uma(a, m, c)}/itens`, detalhe(a, m, c), body);

export const atualizarItem = (a: Acesso, m: string, c: string, item: string, body: unknown): Promise<ApiResult<Cotacao>> =>
  chamar(a, "PUT", `${uma(a, m, c)}${apiPath`/itens/${item}`}`, detalhe(a, m, c, { id: item, presente: true }), body);

/** DELETE …/itens/{id}: 409 ao excluir o último item de uma cotação selecionada. */
export const excluirItem = (a: Acesso, m: string, c: string, item: string): Promise<ApiResult<Cotacao>> =>
  chamar(a, "DELETE", `${uma(a, m, c)}${apiPath`/itens/${item}`}`, detalhe(a, m, c, { id: item, presente: false }));

/** PUT …/selecionar ou …/desmarcar, sem corpo e idempotentes. Selecionar sem itens → 409. */
export const alterarSelecao = (a: Acesso, m: string, c: string, selecionar: boolean): Promise<ApiResult<Cotacao>> =>
  chamar(a, "PUT", `${uma(a, m, c)}/${selecionar ? "selecionar" : "desmarcar"}`, detalhe(a, m, c));

/** GET: fornecedores da família, por nome. */
export const listarFornecedores = (a: Acesso): Promise<ApiResult<Fornecedor[]>> =>
  chamar(a, "GET", apiPath`/familias/${a.familiaId}/fornecedores`, (d) => parseFornecedores(d, a.familiaId));

export const cadastrarFornecedor = (a: Acesso, body: unknown): Promise<ApiResult<Fornecedor>> =>
  chamar(a, "POST", apiPath`/familias/${a.familiaId}/fornecedores`, (d) => parseFornecedor(d, a.familiaId), body);
