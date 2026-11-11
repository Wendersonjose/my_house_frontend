import "server-only";

import { invalidResponseError } from "@/lib/api/errors";
import type { JsonValue } from "@/lib/api/json";
import { apiPath, springRequest, type ApiResult } from "@/lib/api/spring-client";
import type { Competencia } from "@/lib/dates";

import {
  parseCategoria,
  parseCategorias,
  parseConta,
  parseContas,
  parseImoveisResumo,
  parseLancamento,
  parseLancamentos,
} from "./parse";
import type { Categoria, Conta, ImovelResumo, Lancamento } from "./types";

/**
 * Integração server-side com os controllers financeiros. Todas as funções
 * recebem o token e a família já resolvidos por `requireFamilyScope` (ou
 * pela versão para Server Actions); nada aqui aceita identidade do navegador.
 */

export type Acesso = { accessToken: string; familiaId: string };

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

async function chamar<T>(
  acesso: Acesso,
  method: Metodo,
  path: string,
  parse: (data: JsonValue | undefined) => T | null,
  body?: unknown,
): Promise<ApiResult<T>> {
  const result = await springRequest({ method, path, accessToken: acesso.accessToken, body });
  if (!result.ok) return result;
  const data = parse(result.data);
  if (data === null) return { ok: false, error: invalidResponseError(result.status) };
  return { ok: true, data, status: result.status };
}

const semCorpo = () => true as const;

// ---------------------------------------------------------------- Categorias

const categorias = (familiaId: string) => apiPath`/familias/${familiaId}/financas/categorias`;
const categoria = (familiaId: string, id: string) => apiPath`/familias/${familiaId}/financas/categorias/${id}`;

/** Somente categorias ativas, em ordem alfabética (regra do backend). */
export const listarCategorias = (a: Acesso): Promise<ApiResult<Categoria[]>> =>
  chamar(a, "GET", categorias(a.familiaId), parseCategorias);

/** Também devolve categorias desativadas (útil para exibir lançamentos antigos). */
export const buscarCategoria = (a: Acesso, id: string): Promise<ApiResult<Categoria>> =>
  chamar(a, "GET", categoria(a.familiaId, id), parseCategoria);

export const criarCategoria = (a: Acesso, body: unknown): Promise<ApiResult<Categoria>> =>
  chamar(a, "POST", categorias(a.familiaId), parseCategoria, body);

export const renomearCategoria = (a: Acesso, id: string, body: unknown): Promise<ApiResult<Categoria>> =>
  chamar(a, "PUT", categoria(a.familiaId, id), parseCategoria, body);

/** DELETE = desativação lógica (204). */
export const desativarCategoria = (a: Acesso, id: string): Promise<ApiResult<true>> =>
  chamar(a, "DELETE", categoria(a.familiaId, id), semCorpo);

// ---------------------------------------------------------------- Contas

const contas = (familiaId: string) => apiPath`/familias/${familiaId}/financas/contas`;

/** Somente contas ativas, por nome. Não há detalhe, edição nem exclusão no contrato. */
export const listarContas = (a: Acesso): Promise<ApiResult<Conta[]>> => chamar(a, "GET", contas(a.familiaId), parseContas);

export const criarConta = (a: Acesso, body: unknown): Promise<ApiResult<Conta>> =>
  chamar(a, "POST", contas(a.familiaId), parseConta, body);

// ---------------------------------------------------------------- Lançamentos

/** Limite fixo do LancamentoRepository (sem paginação no servidor). */
export const LIMITE_LANCAMENTOS = 500;

export type FiltroServidorLancamentos = { mes: Competencia | null; imovelId: number | null };

export function listarLancamentos(a: Acesso, filtro: FiltroServidorLancamentos): Promise<ApiResult<Lancamento[]>> {
  const params = new URLSearchParams();
  if (filtro.mes) params.set("mes", filtro.mes);
  if (filtro.imovelId !== null) params.set("imovelId", String(filtro.imovelId));
  const query = params.toString();
  const path = apiPath`/familias/${a.familiaId}/financas/lancamentos` + (query ? `?${query}` : "");
  return chamar(a, "GET", path, (d) => parseLancamentos(d, a.familiaId));
}

export const buscarLancamento = (a: Acesso, id: string): Promise<ApiResult<Lancamento>> =>
  chamar(a, "GET", apiPath`/familias/${a.familiaId}/financas/lancamentos/${id}`, (d) => parseLancamento(d, a.familiaId));

export const criarLancamento = (a: Acesso, body: unknown): Promise<ApiResult<Lancamento>> =>
  chamar(a, "POST", apiPath`/familias/${a.familiaId}/financas/lancamentos`, (d) => parseLancamento(d, a.familiaId), body);

export const atualizarLancamento = (a: Acesso, id: string, body: unknown): Promise<ApiResult<Lancamento>> =>
  chamar(a, "PUT", apiPath`/familias/${a.familiaId}/financas/lancamentos/${id}`, (d) => parseLancamento(d, a.familiaId), body);

/**
 * PATCH …/pagar: marca o lançamento como EFETIVADO na data informada. Não é
 * transferência bancária. A API responde 409 para lançamento cancelado.
 */
export const pagarLancamento = (a: Acesso, id: string, body: unknown): Promise<ApiResult<Lancamento>> =>
  chamar(a, "PATCH", apiPath`/familias/${a.familiaId}/financas/lancamentos/${id}/pagar`, (d) => parseLancamento(d, a.familiaId), body);

// ---------------------------------------------------------------- Imóveis (apenas consulta autorizada)

/**
 * GET /imoveis: a API devolve só imóveis vinculados a famílias em que o
 * usuário é membro ativo (findAllAutorizados). Usado aqui apenas para o
 * filtro e o campo opcional de imóvel nos lançamentos.
 */
export async function listarImoveisAutorizados(accessToken: string): Promise<ApiResult<ImovelResumo[]>> {
  const result = await springRequest({ method: "GET", path: "/imoveis", accessToken });
  if (!result.ok) return result;
  const data = parseImoveisResumo(result.data);
  if (data === null) return { ok: false, error: invalidResponseError(result.status) };
  return { ok: true, data, status: result.status };
}
