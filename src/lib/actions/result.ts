import type { ApiError, ApiErrorKind } from "@/lib/api/errors";

/**
 * Resultado padrão das Server Actions de domínio. Serializável e sem
 * segredos: nunca inclui token, cabeçalhos ou corpo bruto da API.
 */
export type ActionErrorKind = ApiErrorKind | "invalid_input" | "unavailable";

export type ActionResult<T = undefined> =
  | { ok: true; message: string; data: T }
  | { ok: false; kind: ActionErrorKind; message: string; fieldErrors: Record<string, string> };

export type ActionFailure = Extract<ActionResult, { ok: false }>;

const PADRAO: Record<ApiErrorKind, string> = {
  validation: "A API recusou os dados enviados.",
  unauthorized: "Sua sessão expirou. Entre novamente para continuar.",
  forbidden: "Sua conta não tem acesso a esta família. Nenhum dado foi alterado.",
  not_found: "Registro não encontrado nesta família.",
  conflict: "A operação conflita com dados já existentes.",
  payload_too_large: "O envio ultrapassa o tamanho aceito.",
  network: "Não foi possível conectar à API. Tente novamente.",
  server: "A API está indisponível no momento. Tente novamente em instantes.",
  invalid_response: "A API respondeu em um formato inesperado.",
  unexpected: "Não foi possível concluir a operação.",
};

/**
 * Converte um erro da API em resultado de ação. Mensagens da API têm
 * prioridade; `overrides` cobre respostas que o backend envia sem corpo
 * (ResponseStatusException com include-message=never).
 */
export function actionErrorFromApi(error: ApiError, overrides: Partial<Record<ApiErrorKind, string>> = {}): ActionFailure {
  const fieldErrors: Record<string, string> = {};
  for (const { campo, mensagem } of error.fieldErrors) fieldErrors[campo] ??= mensagem;
  const apiMessage = error.kind === "validation" || error.kind === "conflict" || error.kind === "not_found" ? error.message : null;
  return {
    ok: false,
    kind: error.kind,
    message: apiMessage ?? overrides[error.kind] ?? PADRAO[error.kind],
    fieldErrors,
  };
}

/** Erros de validação local (schema Zod no servidor). */
export function invalidInput(issues: { path: PropertyKey[]; message: string }[]): ActionFailure {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_";
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false, kind: "invalid_input", message: "Revise os campos destacados.", fieldErrors };
}

export function unavailable(message: string): ActionFailure {
  return { ok: false, kind: "unavailable", message, fieldErrors: {} };
}
