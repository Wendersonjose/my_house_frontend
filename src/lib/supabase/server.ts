import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getSupabaseConfig } from "@/lib/env";

/**
 * Cliente Supabase para Server Components e Server Actions.
 * Criado por requisição (nunca reutilizado entre usuários).
 * Retorna null quando o Supabase não está configurado.
 */
export async function createSupabaseServerClient() {
  const config = getSupabaseConfig();
  if (!config) return null;

  const cookieStore = await cookies();

  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components não podem gravar cookies. A renovação da sessão
          // acontece no proxy (src/proxy.ts), que roda antes da renderização.
        }
      },
    },
  });
}
