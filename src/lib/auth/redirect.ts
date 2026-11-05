/**
 * Retorno seguro após o login: aceita somente caminhos internos da aplicação.
 * Rejeita URLs absolutas, protocol-relative (//host), barras invertidas,
 * caracteres de controle e a própria página de login.
 */

export const DEFAULT_AFTER_LOGIN = "/painel";
const FAKE_ORIGIN = "http://interno.invalid";

export function safeRedirectPath(raw: unknown, fallback = DEFAULT_AFTER_LOGIN): string {
  if (typeof raw !== "string") return fallback;
  const value = raw.trim();
  if (!value || value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (value.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;

  let url: URL;
  try {
    url = new URL(value, FAKE_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== FAKE_ORIGIN) return fallback;
  if (url.pathname === "/login" || url.pathname.startsWith("/login/")) return fallback;
  if (url.pathname.startsWith("/_next") || url.pathname.startsWith("/api/")) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}
