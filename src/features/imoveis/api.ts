import "server-only";

import { invalidResponseError } from "@/lib/api/errors";
import type { JsonValue } from "@/lib/api/json";
import { apiPath, springRequest, type ApiResult } from "@/lib/api/spring-client";

import { parseImoveis, parseImovel } from "./parse";
import type { Imovel } from "./types";

/**
 * Integração server-side com o ImovelController. As rotas sem família na URL
 * são restritas pelo Spring aos imóveis de famílias em que o usuário do JWT
 * é membro ativo (findAllAutorizados / findByIdAutorizado).
 */

async function chamar<T>(
  accessToken: string,
  method: "GET" | "POST" | "PATCH",
  path: string,
  parse: (d: JsonValue | undefined) => T | null,
  body?: unknown,
): Promise<ApiResult<T>> {
  const result = await springRequest({ method, path, accessToken, body });
  if (!result.ok) return result;
  const data = parse(result.data);
  if (data === null) return { ok: false, error: invalidResponseError(result.status) };
  return { ok: true, data, status: result.status };
}

/** GET /imoveis: imóveis de todas as famílias do usuário (o DTO não informa a família). */
export const listarImoveis = (token: string): Promise<ApiResult<Imovel[]>> => chamar(token, "GET", "/imoveis", parseImoveis);

export const buscarImovel = (token: string, id: number): Promise<ApiResult<Imovel>> =>
  chamar(token, "GET", apiPath`/imoveis/${id}`, parseImovel);

/** POST /familias/{familiaId}/imoveis: exige papel ADMIN na família (403 caso contrário). */
export const cadastrarImovel = (token: string, familiaId: string, body: unknown): Promise<ApiResult<Imovel>> =>
  chamar(token, "POST", apiPath`/familias/${familiaId}/imoveis`, parseImovel, body);

/** PATCH /imoveis/{id}: campos ausentes ou `null` são mantidos pela API. */
export const atualizarImovel = (token: string, id: number, body: unknown): Promise<ApiResult<Imovel>> =>
  chamar(token, "PATCH", apiPath`/imoveis/${id}`, parseImovel, body);

/** Mensagem quando a regra "só ADMIN altera imóvel" impede a ação. */
export const MOTIVO_SEM_PAPEL_IMOVEIS =
  "Somente administradores alteram imóveis. Como a API não informa a família de cada imóvel, é preciso ser administrador em todas as suas famílias.";

/** Identificador de imóvel na URL: Long positivo. */
export function lerImovelId(raw: string): number | null {
  if (!/^[1-9]\d{0,15}$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : null;
}
