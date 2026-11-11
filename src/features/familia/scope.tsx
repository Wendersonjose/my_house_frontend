import "server-only";

import { ConfigState } from "@/components/feedback/config-state";
import type { AuthenticatedUser } from "@/lib/auth/session";

import { resolveFamilyAccess } from "./access";
import { FamilyUnavailableState } from "./components/family-unavailable";

export type FamilyScope =
  | { ok: true; user: AuthenticatedUser; accessToken: string; familiaId: string }
  | { ok: false; view: React.ReactNode };

/**
 * Versão para páginas: converte falhas de acesso em estados visuais.
 * O token retornado só deve ser repassado ao cliente Spring no servidor.
 */
export async function requireFamilyScope(returnTo: string): Promise<FamilyScope> {
  const access = await resolveFamilyAccess(returnTo);
  if (access.ok) return access;

  const { failure } = access;
  if (failure.reason === "familia") return { ok: false, view: <FamilyUnavailableState motivo={failure.motivo} /> };
  return { ok: false, view: <ConfigState problem={failure.reason} /> };
}
