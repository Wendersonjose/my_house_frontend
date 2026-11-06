import "server-only";

/**
 * Leitura centralizada das variáveis de ambiente usadas no servidor.
 * Nenhuma função aqui devolve segredo: a chave publishable do Supabase é
 * pública por definição e a URL do Spring fica restrita ao servidor.
 */

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export type SupabaseConfig = { url: string; publishableKey: string };

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  } catch {
    return null;
  }
  return { url, publishableKey };
}

export type SpringConfig =
  | { status: "ok"; baseUrl: URL }
  | { status: "missing" }
  | { status: "invalid" };

export function getSpringConfig(
  raw: string | undefined = process.env.SPRING_API_BASE_URL,
): SpringConfig {
  const value = raw?.trim();
  if (!value) return { status: "missing" };
  try {
    const baseUrl = new URL(value);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      return { status: "invalid" };
    }
    if (baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
      return { status: "invalid" };
    }
    // Normaliza para terminar em "/" e permitir prefixo de caminho (ex.: /api/).
    if (!baseUrl.pathname.endsWith("/")) baseUrl.pathname = `${baseUrl.pathname}/`;
    return { status: "ok", baseUrl };
  } catch {
    return { status: "invalid" };
  }
}

export type FamilyConfig =
  | { status: "ok"; familiaId: string }
  | { status: "missing" }
  | { status: "invalid" }
  | { status: "blocked-environment" };

/**
 * APP_DEV_FAMILY_ID é aceito somente em `next dev` ou em ambiente marcado
 * explicitamente como isolado. O valor não prova vínculo: o Spring confirma
 * a associação do usuário autenticado à família em cada requisição.
 */
export function getFamilyConfig(
  env: Record<string, string | undefined> = process.env,
): FamilyConfig {
  const value = env.APP_DEV_FAMILY_ID?.trim();
  if (!value) return { status: "missing" };
  const allowed =
    env.NODE_ENV === "development" || env.APP_ISOLATED_ENVIRONMENT === "true";
  if (!allowed) return { status: "blocked-environment" };
  if (!isUuid(value)) return { status: "invalid" };
  return { status: "ok", familiaId: value.toLowerCase() };
}
