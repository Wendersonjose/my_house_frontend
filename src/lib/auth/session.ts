import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Camada de acesso à sessão (Data Access Layer).
 *
 * - Identidade: validada com `getClaims()` (verifica assinatura e expiração do JWT).
 * - Token para o Spring: obtido com `getSession()` somente DEPOIS da validação;
 *   os dados da sessão em cookie não são usados como prova de identidade.
 * - O token nunca é devolvido para Client Components nem registrado em log.
 */

export type AuthenticatedUser = { id: string; email: string | null };

export type AuthState =
  | { status: "authenticated"; user: AuthenticatedUser }
  | { status: "anonymous" }
  | { status: "not-configured" };

export async function getAuthState(): Promise<AuthState> {
  // Validar o JWT depende do relógio: nunca durante o prerender.
  await connection();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "not-configured" };

  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return { status: "anonymous" };

  return {
    status: "authenticated",
    user: {
      id: claims.sub,
      email: typeof claims.email === "string" ? claims.email : null,
    },
  };
}

/**
 * Token validado da sessão, sem redirecionar (para componentes auxiliares,
 * como o cabeçalho). Mesmas checagens de `requireAccessToken`.
 */
export async function getAuthToken(): Promise<string | null> {
  await connection();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return null;
  const tokenClaims = await supabase.auth.getClaims(token);
  return tokenClaims.error || tokenClaims.data?.claims.sub !== data.claims.sub ? null : token;
}

export type AccessTokenState =
  | { status: "ok"; user: AuthenticatedUser; accessToken: string }
  | { status: "not-configured" };

/**
 * Exige usuário autenticado. Sem sessão válida, redireciona ao login
 * preservando o caminho interno de retorno.
 */
export async function requireAccessToken(returnTo: string): Promise<AccessTokenState> {
  await connection();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "not-configured" };

  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }

  // Somente após a validação: obtém o token a encaminhar e confere que é o
  // mesmo usuário validado (o token encaminhado também é verificado).
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  const tokenClaims = accessToken ? await supabase.auth.getClaims(accessToken) : null;
  if (!accessToken || tokenClaims?.error || tokenClaims?.data?.claims.sub !== claims.sub) {
    redirect(`/login?motivo=sessao-expirada&next=${encodeURIComponent(returnTo)}`);
  }

  return {
    status: "ok",
    user: { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null },
    accessToken,
  };
}
