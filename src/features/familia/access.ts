import "server-only";

import { requireAccessToken, type AuthenticatedUser } from "@/lib/auth/session";
import { getSpringConfig } from "@/lib/env";
import { resolveFamilyContext, type FamiliaAtual, type FamilyContext } from "@/lib/family/context";
import type { FamiliaVinculada } from "@/lib/family/selecao";

export type ApiAccessFailure = { reason: "auth-not-configured" } | { reason: "spring-missing" } | { reason: "spring-invalid" };

export type FamilyAccessFailure = ApiAccessFailure | { reason: "familia"; contexto: Exclude<FamilyContext, { status: "selecionada" }> };

export type ApiAccess = { ok: true; user: AuthenticatedUser; accessToken: string } | { ok: false; failure: ApiAccessFailure };

export type FamilyAccess =
  | {
      ok: true;
      user: AuthenticatedUser;
      accessToken: string;
      familiaId: string;
      familia: FamiliaAtual;
      familias: FamiliaVinculada[];
    }
  | { ok: false; failure: FamilyAccessFailure };

/**
 * Sessão válida e API configurada, sem família. Serve às rotas da API que
 * não recebem família na URL (GET /imoveis, GET·PATCH /imoveis/{id},
 * GET /familias/minhas): o Spring usa o usuário do JWT.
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
 * Núcleo comum a páginas, route handlers e Server Actions:
 * 1. sessão válida (sem sessão: redireciona ao login com retorno);
 * 2. API configurada;
 * 3. família resolvida no servidor a partir de GET /familias/minhas
 *    (nunca enviada pelo navegador).
 * O vínculo real é confirmado pelo Spring em cada requisição.
 */
export async function resolveFamilyAccess(returnTo: string): Promise<FamilyAccess> {
  const api = await resolveApiAccess(returnTo);
  if (!api.ok) return api;

  const contexto = await resolveFamilyContext(api.accessToken);
  if (contexto.status !== "selecionada") return { ok: false, failure: { reason: "familia", contexto } };

  return {
    ok: true,
    user: api.user,
    accessToken: api.accessToken,
    familiaId: contexto.familia.familiaId,
    familia: contexto.familia,
    familias: contexto.familias,
  };
}

/** Mensagem para Server Actions quando a família não está disponível. */
export function mensagemSemFamilia(contexto: Exclude<FamilyContext, { status: "selecionada" }>): string {
  if (contexto.status === "nenhuma") return "Sua conta não tem vínculo ativo com nenhuma família. Nenhum dado foi enviado.";
  if (contexto.status === "escolher") return "Escolha a família antes de continuar. Nenhum dado foi enviado.";
  if (contexto.error.kind === "unauthorized") return "Sua sessão expirou. Entre novamente para continuar.";
  return "Não foi possível confirmar sua família agora. Nenhum dado foi enviado.";
}
