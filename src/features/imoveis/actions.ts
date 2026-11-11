"use server";

import { redirect } from "next/navigation";

import { resolveApiAccess, resolveFamilyAccess } from "@/features/familia/access";
import { falhaDeAcesso } from "@/features/familia/falha";
import { listarMinhasFamilias, podeAlterarImoveis } from "@/lib/family/context";
import { actionErrorFromApi, invalidInput, unavailable, type ActionResult } from "@/lib/actions/result";

import { atualizarImovel, buscarImovel, cadastrarImovel, lerImovelId } from "./api";
import { imovelCadastroPayload, imovelPatchPayload, imovelSchema } from "./schemas";

/**
 * Mutações de imóveis. A entrada é validada de novo no servidor; a família
 * (cadastro) vem do contexto do servidor, nunca do navegador; o imóvel a
 * atualizar é relido na API antes do PATCH para calcular só o que mudou.
 */

const DUPLICADO = "Já existe um imóvel com o mesmo CNM, matrícula no cartório ou cadastro municipal.";

export async function cadastrarImovelAction(input: unknown): Promise<ActionResult> {
  const parsed = imovelSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const access = await resolveFamilyAccess("/imoveis/novo");
  if (!access.ok) return falhaDeAcesso(access.failure);
  if (access.familia.papel !== "ADMIN") {
    return { ok: false, kind: "forbidden", message: "Somente administradores da família podem cadastrar imóveis. Nada foi enviado.", fieldErrors: {} };
  }

  const result = await cadastrarImovel(access.accessToken, access.familiaId, imovelCadastroPayload(parsed.data));
  if (!result.ok) {
    return actionErrorFromApi(result.error, {
      forbidden: "Somente administradores da família podem cadastrar imóveis. Nada foi enviado ao cadastro.",
      conflict: DUPLICADO,
    });
  }
  redirect(`/imoveis/${result.data.id}?aviso=imovel-criado`);
}

export async function atualizarImovelAction(idRaw: string, input: unknown): Promise<ActionResult> {
  const id = lerImovelId(idRaw);
  if (id === null) return unavailable("Imóvel inválido.");
  const parsed = imovelSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const access = await resolveApiAccess(`/imoveis/${id}/editar`);
  if (!access.ok) return unavailable("A integração não está configurada neste ambiente. Nenhum dado foi enviado.");

  // Regra do proprietário: só ADMIN altera imóvel. A API publicada não exige o
  // papel no PATCH (BACK-004), então a regra é aplicada aqui, no servidor.
  const familias = await listarMinhasFamilias(access.accessToken);
  if (!familias.ok) return actionErrorFromApi(familias.error);
  if (!podeAlterarImoveis(familias.data)) {
    return {
      ok: false,
      kind: "forbidden",
      message: "Somente administradores podem alterar imóveis. Com mais de uma família, é preciso ser administrador em todas, porque a API não informa a família de cada imóvel.",
      fieldErrors: {},
    };
  }

  const atual = await buscarImovel(access.accessToken, id);
  if (!atual.ok) return actionErrorFromApi(atual.error, { not_found: "Imóvel não encontrado entre os imóveis das suas famílias." });

  const patch = imovelPatchPayload(parsed.data, atual.data);
  if (!patch.ok) return { ok: false, kind: "invalid_input", message: "Revise os campos destacados.", fieldErrors: patch.fieldErrors };
  if (Object.keys(patch.body).length === 0) {
    return { ok: false, kind: "invalid_input", message: "Nenhuma alteração para salvar.", fieldErrors: {} };
  }

  const result = await atualizarImovel(access.accessToken, id, patch.body);
  if (!result.ok) {
    return actionErrorFromApi(result.error, {
      forbidden: "Sua conta não pode alterar este imóvel. Nada foi alterado.",
      not_found: "Imóvel não encontrado entre os imóveis das suas famílias.",
      conflict: DUPLICADO,
    });
  }
  redirect(`/imoveis/${id}?aviso=imovel-editado`);
}
