"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { actionErrorFromApi, unavailable, type ActionResult } from "@/lib/actions/result";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { COOKIE_FAMILIA, listarMinhasFamilias } from "@/lib/family/context";

import { resolveApiAccess } from "./access";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Seleciona a família ativa. O identificador vem do navegador, então é
 * conferido contra GET /familias/minhas (com o JWT da sessão) antes de ser
 * gravado em cookie httpOnly. Trocar de família leva ao painel, para que
 * nenhuma tela continue exibindo dados da família anterior.
 */
export async function selecionarFamiliaAction(familiaId: unknown, destino?: unknown): Promise<ActionResult> {
  if (typeof familiaId !== "string" || !UUID_RE.test(familiaId)) return unavailable("Família inválida.");
  const api = await resolveApiAccess("/configuracoes");
  if (!api.ok) return unavailable("A integração não está configurada neste ambiente.");

  const familias = await listarMinhasFamilias(api.accessToken);
  if (!familias.ok) return actionErrorFromApi(familias.error);
  const alvo = familias.data.find((f) => f.familiaId === familiaId.toLowerCase());
  if (!alvo) return { ok: false, kind: "forbidden", message: "Sua conta não tem vínculo ativo com essa família.", fieldErrors: {} };

  (await cookies()).set(COOKIE_FAMILIA, alvo.familiaId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect(safeRedirectPath(destino, "/painel"));
}
