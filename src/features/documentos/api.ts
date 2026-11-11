import "server-only";

import { invalidResponseError } from "@/lib/api/errors";
import type { JsonValue } from "@/lib/api/json";
import { apiPath, springDownload, springRequest, type ApiResult } from "@/lib/api/spring-client";
import type { Acesso } from "@/features/financas/api";

import { parseDocumento, parseDocumentos } from "./parse";
import type { Documento } from "./types";

/** Integração server-side com o DocumentoController (/familias/{familiaId}/documentos). */

async function chamar<T>(
  a: Acesso,
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  parse: (d: JsonValue | undefined) => T | null,
  body?: unknown,
  timeoutMs?: number,
): Promise<ApiResult<T>> {
  const result = await springRequest({ method, path, accessToken: a.accessToken, body, timeoutMs });
  if (!result.ok) return result;
  const data = parse(result.data);
  if (data === null) return { ok: false, error: invalidResponseError(result.status) };
  return { ok: true, data, status: result.status };
}

const base = (familiaId: string) => apiPath`/familias/${familiaId}/documentos`;
const um = (familiaId: string, id: string) => apiPath`/familias/${familiaId}/documentos/${id}`;

/** Somente documentos ativos (a exclusão é lógica). */
export const listarDocumentos = (a: Acesso): Promise<ApiResult<Documento[]>> =>
  chamar(a, "GET", base(a.familiaId), (d) => parseDocumentos(d, a.familiaId));

export const buscarDocumento = (a: Acesso, id: string): Promise<ApiResult<Documento>> =>
  chamar(a, "GET", um(a.familiaId, id), (d) => parseDocumento(d, a.familiaId));

export type VinculoDocumento = { imovelId: number } | { lancamentoId: string };

/**
 * POST multipart: tipoDocumento, descricao e o vínculo vão na query (como
 * @RequestParam no controller); o arquivo vai na parte "arquivo".
 */
export function enviarDocumento(
  a: Acesso,
  dados: { tipoDocumento: string; descricao: string; vinculo: VinculoDocumento },
  arquivo: File,
): Promise<ApiResult<Documento>> {
  const q = new URLSearchParams({ tipoDocumento: dados.tipoDocumento, descricao: dados.descricao });
  if ("imovelId" in dados.vinculo) q.set("imovelId", String(dados.vinculo.imovelId));
  else q.set("lancamentoId", dados.vinculo.lancamentoId);
  const corpo = new FormData();
  corpo.set("arquivo", arquivo, arquivo.name);
  return chamar(a, "POST", `${base(a.familiaId)}?${q.toString()}`, (d) => parseDocumento(d, a.familiaId), corpo, 60_000);
}

/** PUT: apenas tipo e descrição (DadosAtualizacaoDocumento). */
export const atualizarDocumento = (a: Acesso, id: string, body: { tipoDocumento: string; descricao: string }): Promise<ApiResult<Documento>> =>
  chamar(a, "PUT", um(a.familiaId, id), (d) => parseDocumento(d, a.familiaId), body);

/** DELETE: exclusão lógica (204). */
export const excluirDocumento = (a: Acesso, id: string): Promise<ApiResult<true>> =>
  chamar(a, "DELETE", um(a.familiaId, id), () => true as const);

export const baixarDocumento = (a: Acesso, id: string) =>
  springDownload({ path: apiPath`/familias/${a.familiaId}/documentos/${id}/download`, accessToken: a.accessToken, timeoutMs: 60_000 });
