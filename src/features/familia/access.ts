import "server-only";

import { requireAccessToken, type AuthenticatedUser } from "@/lib/auth/session";
import { getSpringConfig } from "@/lib/env";
import { resolveFamilyContext, type FamilyContextUnavailableReason } from "@/lib/family/context";

export type FamilyAccessFailure =
  | { reason: "auth-not-configured" }
  | { reason: "spring-missing" }
  | { reason: "spring-invalid" }
  | { reason: "familia"; motivo: FamilyContextUnavailableReason };

export type FamilyAccess =
  | { ok: true; user: AuthenticatedUser; accessToken: string; familiaId: string }
  | { ok: false; failure: FamilyAccessFailure };

/**
 * Núcleo comum a páginas e Server Actions:
 * 1. sessão válida (sem sessão: redireciona ao login com retorno);
 * 2. API configurada;
 * 3. família resolvida pelo contexto (nunca enviada pelo navegador).
 * O vínculo real é confirmado pelo Spring em cada requisição.
 */
export async function resolveFamilyAccess(returnTo: string): Promise<FamilyAccess> {
  const auth = await requireAccessToken(returnTo);
  if (auth.status === "not-configured") return { ok: false, failure: { reason: "auth-not-configured" } };

  const spring = getSpringConfig();
  if (spring.status !== "ok") {
    return { ok: false, failure: { reason: spring.status === "missing" ? "spring-missing" : "spring-invalid" } };
  }

  const familia = await resolveFamilyContext();
  if (familia.status !== "selecionada") return { ok: false, failure: { reason: "familia", motivo: familia.motivo } };

  return { ok: true, user: auth.user, accessToken: auth.accessToken, familiaId: familia.familiaId };
}
