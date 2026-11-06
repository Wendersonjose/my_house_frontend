import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { safeRedirectPath } from "@/lib/auth/redirect";

/**
 * Renova a sessão do Supabase a cada requisição e protege rotas privadas.
 * Executado em src/proxy.ts antes da renderização.
 */

const PUBLIC_PATHS = ["/login"];

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function hasSupabaseAuthCookie(request: NextRequest) {
  return request.cookies.getAll().some(({ name }) => /^sb-.+-auth-token(\.\d+)?$/.test(name));
}

/** Copia cookies e cabeçalhos anti-cache da resposta da sessão para um redirect. */
function redirectWithSession(url: URL, sessionResponse: NextResponse, sessionHeaders: Record<string, string>) {
  const response = NextResponse.redirect(url);
  for (const cookie of sessionResponse.cookies.getAll()) {
    response.cookies.set(cookie);
  }
  for (const [key, value] of Object.entries(sessionHeaders)) {
    response.headers.set(key, value);
  }
  return response;
}

export async function updateSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  // Sem configuração, as páginas exibem um estado explícito de
  // "autenticação não configurada" e não carregam dados privados.
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  let sessionHeaders: Record<string, string> = {};

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        sessionHeaders = { ...sessionHeaders, ...headers };
        for (const [k, v] of Object.entries(headers)) response.headers.set(k, v);
      },
    },
  });

  // Não inserir código entre a criação do cliente e getClaims():
  // a chamada renova a sessão quando o access token está para expirar.
  const hadAuthCookie = hasSupabaseAuthCookie(request);
  let authenticated = false;
  try {
    const { data, error } = await supabase.auth.getClaims();
    authenticated = !error && Boolean(data?.claims?.sub);
  } catch {
    authenticated = false;
  }

  const { pathname, search } = request.nextUrl;

  if (!authenticated && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    const next = safeRedirectPath(`${pathname}${search}`);
    loginUrl.searchParams.set("next", next);
    if (hadAuthCookie) loginUrl.searchParams.set("motivo", "sessao-expirada");
    return redirectWithSession(loginUrl, response, sessionHeaders);
  }

  if (authenticated && isPublicPath(pathname)) {
    const target = safeRedirectPath(request.nextUrl.searchParams.get("next"));
    return redirectWithSession(new URL(target, request.url), response, sessionHeaders);
  }

  // Páginas autenticadas não devem ser armazenadas em caches compartilhados.
  if (authenticated) response.headers.set("Cache-Control", "private, no-store");

  return response;
}
