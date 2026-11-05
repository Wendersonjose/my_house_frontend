import { isJsonObject, parseJsonPreservingNumbers, type JsonValue } from "./json";

/**
 * Tratamento centralizado de erros da API Spring.
 * Tolera o corpo do TratadorDeErros ({ mensagem, erros[] }), Problem Details
 * (RFC 9457: title/detail), o erro padrão do Spring Boot ({ error, path })
 * e respostas sem corpo (ex.: 401/403 do Spring Security).
 */

export type FieldError = { campo: string; mensagem: string };

export type ApiErrorKind =
  | "validation" // 400
  | "unauthorized" // 401: sessão ausente/expirada ou token rejeitado
  | "forbidden" // 403: autenticado, porém sem acesso (ex.: sem vínculo familiar)
  | "not_found" // 404
  | "conflict" // 409
  | "payload_too_large" // 413
  | "server" // 5xx
  | "network" // falha de conexão / timeout
  | "invalid_response" // corpo fora do contrato
  | "unexpected"; // demais status

export type ApiError = {
  kind: ApiErrorKind;
  status: number | null;
  /** Mensagem vinda da API, quando houver. Exibida apenas como complemento. */
  message: string | null;
  fieldErrors: FieldError[];
};

export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 400) return "validation";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 413) return "payload_too_large";
  if (status >= 500 && status <= 599) return "server";
  return "unexpected";
}

function asString(value: JsonValue | undefined): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function parseErrorBody(text: string): Pick<ApiError, "message" | "fieldErrors"> {
  if (!text.trim()) return { message: null, fieldErrors: [] };
  let body: JsonValue;
  try {
    body = parseJsonPreservingNumbers(text);
  } catch {
    return { message: null, fieldErrors: [] };
  }
  if (!isJsonObject(body)) return { message: null, fieldErrors: [] };

  const message =
    asString(body.mensagem) ??
    asString(body.detail) ??
    asString(body.message) ??
    asString(body.title) ??
    null;

  const fieldErrors: FieldError[] = [];
  const erros = body.erros;
  if (Array.isArray(erros)) {
    for (const item of erros) {
      if (!isJsonObject(item)) continue;
      const campo = asString(item.campo);
      const mensagem = asString(item.mensagem);
      if (campo && mensagem) fieldErrors.push({ campo, mensagem });
    }
  }
  return { message, fieldErrors };
}

export async function apiErrorFromResponse(response: Response): Promise<ApiError> {
  let text = "";
  try {
    text = await response.text();
  } catch {
    text = "";
  }
  const { message, fieldErrors } = parseErrorBody(text);
  return { kind: kindFromStatus(response.status), status: response.status, message, fieldErrors };
}

export function networkError(): ApiError {
  return { kind: "network", status: null, message: null, fieldErrors: [] };
}

export function invalidResponseError(status: number | null): ApiError {
  return { kind: "invalid_response", status, message: null, fieldErrors: [] };
}

/** Agrupa erros por campo para formulários (React Hook Form em etapas futuras). */
export function fieldErrorMap(errors: FieldError[]): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const { campo, mensagem } of errors) {
    (map[campo] ??= []).push(mensagem);
  }
  return map;
}
