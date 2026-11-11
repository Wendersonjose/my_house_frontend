import "server-only";

import { getSpringConfig } from "@/lib/env";
import {
  apiErrorFromResponse,
  invalidResponseError,
  networkError,
  type ApiError,
} from "./errors";
import { parseJsonPreservingNumbers, type JsonValue } from "./json";

/**
 * Cliente HTTP do servidor Next.js para a API Spring.
 *
 * - Envia `Authorization: Bearer <token>` somente para o host configurado em
 *   SPRING_API_BASE_URL; não encaminha cookies do navegador.
 * - Usa `cache: "no-store"`: conteúdo autenticado nunca é compartilhado.
 * - Não segue redirecionamentos, para o token não sair do host configurado.
 * - Nunca registra token em log.
 */

export type ApiResult<T> = { ok: true; data: T; status: number } | { ok: false; error: ApiError };

export type SpringRequest = {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Caminho montado com `apiPath`, relativo à base configurada. */
  path: string;
  accessToken: string;
  body?: unknown;
  timeoutMs?: number;
};

/** Monta um caminho com segmentos codificados: apiPath`/familias/${id}/financas/resumo` */
export function apiPath(strings: TemplateStringsArray, ...values: Array<string | number>): string {
  return strings.reduce(
    (acc, part, index) =>
      acc + part + (index < values.length ? encodeURIComponent(String(values[index])) : ""),
    "",
  );
}

export class SpringConfigError extends Error {
  constructor(readonly reason: "missing" | "invalid") {
    super(`SPRING_API_BASE_URL ${reason === "missing" ? "ausente" : "inválida"}`);
  }
}

export function resolveSpringUrl(baseUrl: URL, path: string): URL {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    throw new Error("Caminho da API inválido");
  }
  const url = new URL(`.${path}`, baseUrl);
  if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) {
    throw new Error("Caminho da API fora da base configurada");
  }
  return url;
}

export async function springRequest(request: SpringRequest): Promise<ApiResult<JsonValue | undefined>> {
  const config = getSpringConfig();
  if (config.status !== "ok") throw new SpringConfigError(config.status);

  const url = resolveSpringUrl(config.baseUrl, request.path);
  const headers = new Headers({
    Accept: "application/json",
    Authorization: `Bearer ${request.accessToken}`,
  });
  let body: string | FormData | undefined;
  if (request.body instanceof FormData) {
    // multipart/form-data: o fetch define o Content-Type com o boundary.
    body = request.body;
  } else if (request.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(request.body);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
      credentials: "omit",
      signal: AbortSignal.timeout(request.timeoutMs ?? 10_000),
    });
  } catch {
    return { ok: false, error: networkError() };
  }

  if (response.status === 204 || response.status === 205) {
    return { ok: true, data: undefined, status: response.status };
  }

  if (!response.ok) {
    if (response.status >= 300 && response.status < 400) {
      return { ok: false, error: { ...invalidResponseError(response.status), kind: "unexpected" } };
    }
    return { ok: false, error: await apiErrorFromResponse(response) };
  }

  let text: string;
  try {
    text = await response.text();
  } catch {
    return { ok: false, error: networkError() };
  }
  if (!text.trim()) return { ok: true, data: undefined, status: response.status };

  try {
    return { ok: true, data: parseJsonPreservingNumbers(text), status: response.status };
  } catch {
    return { ok: false, error: invalidResponseError(response.status) };
  }
}

/**
 * Download binário autenticado (mesmas regras: Bearer só para a base
 * configurada, sem cookies, sem cache, sem seguir redirecionamentos).
 * Em caso de sucesso devolve a resposta para ser repassada em streaming.
 */
export async function springDownload(request: { path: string; accessToken: string; timeoutMs?: number }): Promise<
  { ok: true; response: Response } | { ok: false; error: ApiError }
> {
  const config = getSpringConfig();
  if (config.status !== "ok") throw new SpringConfigError(config.status);
  const url = resolveSpringUrl(config.baseUrl, request.path);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${request.accessToken}` },
      cache: "no-store",
      redirect: "manual",
      credentials: "omit",
      signal: AbortSignal.timeout(request.timeoutMs ?? 30_000),
    });
  } catch {
    return { ok: false, error: networkError() };
  }
  if (response.status >= 300 && response.status < 400) {
    return { ok: false, error: { ...invalidResponseError(response.status), kind: "unexpected" } };
  }
  if (!response.ok) return { ok: false, error: await apiErrorFromResponse(response) };
  return { ok: true, response };
}
