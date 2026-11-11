"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { safeRedirectPath } from "@/lib/auth/redirect";
import { COOKIE_FAMILIA } from "@/lib/family/context";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import type { LoginFormState } from "./types";

/**
 * Server Actions de autenticação. O Next.js valida a origem (Origin x Host)
 * das Server Actions, o que protege estas mutações contra CSRF.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function entrar(_prev: LoginFormState, formData: FormData): Promise<LoginFormState> {
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");
  const next = safeRedirectPath(formData.get("next"));

  const fieldErrors: LoginFormState["fieldErrors"] = {};
  if (!email) fieldErrors.email = "Informe o e-mail.";
  else if (!EMAIL_RE.test(email) || email.length > 254) fieldErrors.email = "Informe um e-mail válido.";
  if (!senha) fieldErrors.senha = "Informe a senha.";
  if (fieldErrors.email || fieldErrors.senha) {
    return { status: "error", message: null, fieldErrors, email };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      status: "error",
      message: "A autenticação não está configurada neste ambiente.",
      fieldErrors: {},
      email,
    };
  }

  let errorCode: string | null = null;
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) errorCode = error.code ?? "unknown";
  } catch {
    errorCode = "network";
  }

  if (errorCode) {
    const messages: Record<string, string> = {
      invalid_credentials: "E-mail ou senha incorretos.",
      email_not_confirmed: "Esta conta ainda não foi confirmada. Fale com quem administra o acesso.",
      user_banned: "Esta conta está bloqueada. Fale com quem administra o acesso.",
      over_request_rate_limit: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
    };
    return {
      status: "error",
      message:
        messages[errorCode] ?? "Não foi possível entrar agora. Verifique sua conexão e tente novamente.",
      fieldErrors: {},
      email,
    };
  }

  redirect(next);
}

export async function sair(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // Mesmo com falha de rede, os cookies locais são removidos pelo cliente.
    }
  }
  // A preferência de família não deve sobreviver à troca de usuário no mesmo navegador.
  (await cookies()).delete(COOKIE_FAMILIA);
  const motivo = formData.get("motivo") === "sessao-expirada" ? "sessao-expirada" : null;
  const next = formData.get("next");
  const params = new URLSearchParams();
  if (motivo) params.set("motivo", motivo);
  if (typeof next === "string" && next) params.set("next", safeRedirectPath(next));
  const query = params.toString();
  redirect(query ? `/login?${query}` : "/login");
}
