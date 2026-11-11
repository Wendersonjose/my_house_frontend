"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { resolveFamilyAccess } from "@/features/familia/access";
import type { Acesso } from "@/features/financas/api";
import { actionErrorFromApi, invalidInput, unavailable, type ActionFailure, type ActionResult } from "@/lib/actions/result";

import { atualizarDocumento, enviarDocumento, excluirDocumento } from "./api";
import { documentoEnvioSchema, documentoMetadadosSchema, validarArquivo } from "./schemas";

/**
 * Mutações de documentos. A família vem do servidor; o vínculo
 * (imóvel/lançamento) é validado aqui e de novo pelo Spring, que responde
 * 404 se ele não pertencer à família.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function acesso(returnTo: string): Promise<Acesso | ActionFailure> {
  const a = await resolveFamilyAccess(returnTo);
  if (a.ok) return { accessToken: a.accessToken, familiaId: a.familiaId };
  return unavailable(
    a.failure.reason === "familia"
      ? "A família ainda não foi identificada. Nenhum dado foi enviado."
      : "A integração não está configurada neste ambiente. Nenhum dado foi enviado.",
  );
}
const falhou = (v: Acesso | ActionFailure): v is ActionFailure => "ok" in v;

const texto = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};

/** Recebe FormData (o arquivo não é serializável como objeto). */
export async function enviarDocumentoAction(fd: FormData): Promise<ActionResult> {
  const parsed = documentoEnvioSchema.safeParse({
    tipoDocumento: texto(fd, "tipoDocumento"),
    descricao: texto(fd, "descricao"),
    vinculo: texto(fd, "vinculo"),
    imovelId: texto(fd, "imovelId"),
    lancamentoId: texto(fd, "lancamentoId"),
  });
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const arquivo = fd.get("arquivo");
  const erroArquivo = validarArquivo(arquivo instanceof File ? arquivo : null);
  if (erroArquivo || !(arquivo instanceof File)) {
    return { ok: false, kind: "invalid_input", message: erroArquivo ?? "Escolha um arquivo.", fieldErrors: { arquivo: erroArquivo ?? "Escolha um arquivo." } };
  }
  const a = await acesso("/documentos/novo");
  if (falhou(a)) return a;

  const result = await enviarDocumento(a, parsed.data, arquivo);
  if (!result.ok) {
    return actionErrorFromApi(result.error, {
      validation: "A API recusou o arquivo: confira o formato (PDF, JPG ou PNG), o conteúdo e o tamanho.",
      not_found: "O imóvel ou lançamento escolhido não pertence a esta família.",
      payload_too_large: "O arquivo excede o tamanho aceito.",
    });
  }
  redirect(`/documentos/${result.data.id}?aviso=documento-enviado`);
}

export async function atualizarDocumentoAction(id: string, input: unknown): Promise<ActionResult> {
  if (!UUID_RE.test(id)) return unavailable("Documento inválido.");
  const parsed = documentoMetadadosSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const a = await acesso(`/documentos/${id}`);
  if (falhou(a)) return a;

  const result = await atualizarDocumento(a, id, parsed.data);
  if (!result.ok) return actionErrorFromApi(result.error, { not_found: "Documento não encontrado nesta família." });
  refresh();
  return { ok: true, message: "Informações do documento salvas.", data: undefined };
}

export async function excluirDocumentoAction(id: string): Promise<ActionResult> {
  if (!UUID_RE.test(id)) return unavailable("Documento inválido.");
  const a = await acesso(`/documentos/${id}`);
  if (falhou(a)) return a;

  const result = await excluirDocumento(a, id);
  if (!result.ok) return actionErrorFromApi(result.error, { not_found: "Documento não encontrado ou já excluído." });
  redirect("/documentos?aviso=documento-excluido");
}
