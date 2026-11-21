import "server-only";

import type { Acesso } from "@/features/financas/api";
import { invalidResponseError } from "@/lib/api/errors";
import type { JsonValue } from "@/lib/api/json";
import { apiPath, springRequest, type ApiResult } from "@/lib/api/spring-client";

import { parseManutencao, parseManutencoes } from "./parse";
import type { AcaoManutencao } from "./regras";
import type { Manutencao } from "./types";

/**
 * Integração server-side com o ManutencaoController
 * (/familias/{familiaId}/manutencoes). A família vem do servidor; o Spring
 * confere o vínculo (403) e o pertencimento do registro (404).
 */

async function chamar<T>(
  a: Acesso,
  method: "GET" | "POST" | "PUT" | "PATCH",
  path: string,
  parse: (d: JsonValue | undefined) => T | null,
  body?: unknown,
): Promise<ApiResult<T>> {
  const result = await springRequest({ method, path, accessToken: a.accessToken, body });
  if (!result.ok) return result;
  const data = parse(result.data);
  if (data === null) return { ok: false, error: invalidResponseError(result.status) };
  return { ok: true, data, status: result.status };
}

const base = (f: string) => apiPath`/familias/${f}/manutencoes`;
const uma = (f: string, id: string) => apiPath`/familias/${f}/manutencoes/${id}`;

/** GET: todas as manutenções da família, por criadoEm desc. Sem filtros nem paginação na API. */
export const listarManutencoes = (a: Acesso): Promise<ApiResult<Manutencao[]>> =>
  chamar(a, "GET", base(a.familiaId), (d) => parseManutencoes(d, a.familiaId));

export const buscarManutencao = (a: Acesso, id: string): Promise<ApiResult<Manutencao>> =>
  chamar(a, "GET", uma(a.familiaId, id), (d) => parseManutencao(d, a.familiaId));

/** POST (201). 400 quando o imóvel não pertence à família. */
export const cadastrarManutencao = (a: Acesso, body: unknown): Promise<ApiResult<Manutencao>> =>
  chamar(a, "POST", base(a.familiaId), (d) => parseManutencao(d, a.familiaId), body);

/** PUT com todos os campos editáveis. 409 se encerrada ou em conflito de versão. */
export const atualizarManutencao = (a: Acesso, id: string, body: unknown): Promise<ApiResult<Manutencao>> =>
  chamar(a, "PUT", uma(a.familiaId, id), (d) => parseManutencao(d, a.familiaId), body);

/** PATCH …/{acao} sem corpo. 409 se a transição não for permitida ou houver conflito. */
export const alterarStatusManutencao = (a: Acesso, id: string, acao: AcaoManutencao): Promise<ApiResult<Manutencao>> =>
  chamar(a, "PATCH", `${uma(a.familiaId, id)}/${acao}`, (d) => parseManutencao(d, a.familiaId));
