import "server-only";

import { ConfigState } from "@/components/feedback/config-state";
import { requireAccessToken, type AuthenticatedUser } from "@/lib/auth/session";
import { getSpringConfig } from "@/lib/env";
import { resolveFamilyContext } from "@/lib/family/context";

import { FamilyUnavailableState } from "./components/family-unavailable";

export type FamilyScope =
  | { ok: true; user: AuthenticatedUser; accessToken: string; familiaId: string }
  | { ok: false; view: React.ReactNode };

/**
 * Sequência comum às telas com escopo de família:
 * 1. exige sessão válida (redireciona ao login com retorno);
 * 2. confere a configuração da API;
 * 3. resolve o contexto de família (nunca um UUID fixo em produção).
 *
 * O token retornado só deve ser repassado ao cliente Spring no servidor.
 */
export async function requireFamilyScope(returnTo: string): Promise<FamilyScope> {
  const auth = await requireAccessToken(returnTo);
  if (auth.status === "not-configured") {
    return { ok: false, view: <ConfigState problem="auth-not-configured" /> };
  }

  const spring = getSpringConfig();
  if (spring.status !== "ok") {
    return { ok: false, view: <ConfigState problem={spring.status === "missing" ? "spring-missing" : "spring-invalid"} /> };
  }

  const familia = await resolveFamilyContext();
  if (familia.status !== "selecionada") {
    return { ok: false, view: <FamilyUnavailableState motivo={familia.motivo} /> };
  }

  return { ok: true, user: auth.user, accessToken: auth.accessToken, familiaId: familia.familiaId };
}
