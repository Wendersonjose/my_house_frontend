import "server-only";

import { ConfigState } from "@/components/feedback/config-state";
import type { AuthenticatedUser } from "@/lib/auth/session";
import type { FamiliaAtual } from "@/lib/family/context";
import type { FamiliaVinculada } from "@/lib/family/selecao";

import { resolveApiAccess, resolveFamilyAccess } from "./access";
import { FamilyUnavailableState } from "./components/family-unavailable";

export type FamilyScope =
  | { ok: true; user: AuthenticatedUser; accessToken: string; familiaId: string; familia: FamiliaAtual; familias: FamiliaVinculada[] }
  | { ok: false; view: React.ReactNode };

export type ApiScope = { ok: true; user: AuthenticatedUser; accessToken: string } | { ok: false; view: React.ReactNode };

/**
 * Versão para páginas: converte falhas de acesso em estados visuais.
 * O token retornado só deve ser repassado ao cliente Spring no servidor.
 */
export async function requireFamilyScope(returnTo: string): Promise<FamilyScope> {
  const access = await resolveFamilyAccess(returnTo);
  if (access.ok) return access;

  const { failure } = access;
  if (failure.reason === "familia") return { ok: false, view: <FamilyUnavailableState contexto={failure.contexto} returnTo={returnTo} /> };
  return { ok: false, view: <ConfigState problem={failure.reason} /> };
}

/** Para páginas cujas rotas da API não recebem família (imóveis). */
export async function requireApiScope(returnTo: string): Promise<ApiScope> {
  const access = await resolveApiAccess(returnTo);
  if (access.ok) return access;
  return { ok: false, view: <ConfigState problem={access.failure.reason} /> };
}
