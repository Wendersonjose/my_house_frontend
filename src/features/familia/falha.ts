import type { ActionFailure } from "@/lib/actions/result";

import type { FamilyAccessFailure } from "./access";

/**
 * Converte a falha de acesso em resultado de Server Action. Sessão recusada
 * pela API vira `unauthorized` (a interface oferece novo login); o restante
 * vira `unavailable`. Em todos os casos nada foi enviado à API.
 */
export function falhaDeAcesso(failure: FamilyAccessFailure): ActionFailure {
  if (failure.reason !== "familia") {
    return { ok: false, kind: "unavailable", message: "A integração não está configurada neste ambiente. Nenhum dado foi enviado.", fieldErrors: {} };
  }
  const c = failure.contexto;
  if (c?.status === "erro" && c.error.kind === "unauthorized") {
    return { ok: false, kind: "unauthorized", message: "Sua sessão expirou. Entre novamente para continuar.", fieldErrors: {} };
  }
  const message =
    c?.status === "nenhuma"
      ? "Sua conta não tem vínculo ativo com nenhuma família. Nenhum dado foi enviado."
      : c?.status === "escolher"
        ? "Escolha a família antes de continuar. Nenhum dado foi enviado."
        : "Não foi possível confirmar sua família agora. Nenhum dado foi enviado.";
  return { ok: false, kind: "unavailable", message, fieldErrors: {} };
}
