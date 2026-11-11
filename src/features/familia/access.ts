import "server-only";

import { requireAccessToken, type AuthenticatedUser } from "@/lib/auth/session";
import { getSpringConfig } from "@/lib/env";
import { resolveFamilyContext, type FamilyContextUnavailableReason } from "@/lib/family/context";

export type ApiAccessFailure = { reason: "auth-not-configured" } | { reason: "spring-missing" } | { reason: "spring-invalid" };

export type FamilyAccessFailure = ApiAccessFailure | { reason: "familia"; motivo: FamilyContextUnavailableReason };

export type ApiAccess = { ok: true; user: AuthenticatedUser; accessToken: string } | { ok: false; failure: ApiAccessFailure };

export type FamilyAccess =
  | { ok: true; user: AuthenticatedUser; accessToken: string; familiaId: string }
  | { ok: false; failure: FamilyAccessFailure };

/**
 * Sessão válida e API configurada, sem família. Serve às rotas da API que
 * não recebem família na URL (GET /imoveis, GET·PATCH /imoveis/{id}): o
 * Spring restringe a resposta aos vínculos do usuário do JWT.
 */
export async function resolveApiAccess(returnTo: string): Promise<ApiAccess> {
  const auth = await requireAccessToken(returnTo);
  if (auth.status === "not-configured") return { ok: false, failure: { reason: "auth-not-configured" } };

  const spring = getSpringConfig();
  if (spring.status !== "ok") {
    return { ok: false, failure: { reason: spring.status === "missing" ? "spring-missing" : "spring-invalid" } };
  }
  return { ok: true, user: auth.user, accessToken: auth.accessToken };
}

/**
 * Núcleo comum a páginas e Server Actions:
 * 1. sessão válida (sem sessão: redireciona ao login com retorno);
 * 2. API configurada;
 * 3. família resolvida pelo contexto (nunca enviada pelo navegador).
 * O vínculo real é confirmado pelo Spring em cada requisição.
 */
export async function resolveFamilyAccess(returnTo: string): Promise<FamilyAccess> {
  const api = await resolveApiAccess(returnTo);
  if (!api.ok) return api;

  const familia = await resolveFamilyContext();
  if (familia.status !== "selecionada") return { ok: false, failure: { reason: "familia", motivo: familia.motivo } };

  return { ok: true, user: api.user, accessToken: api.accessToken, familiaId: familia.familiaId };
}
