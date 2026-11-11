import { z } from "zod";

import { FORMATOS_ACEITOS, LIMITE_ENVIO_BYTES, TIPO_DOCUMENTO_RE, formatBytes } from "./types";

/** Mesmas regras do DocumentoService e de DadosAtualizacaoDocumento. */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const tipo = z.string().trim().regex(TIPO_DOCUMENTO_RE, "Escolha o tipo do documento.");
const descricao = z.string().trim().min(1, "Informe a descrição.").max(255, "Use no máximo 255 caracteres.");

export const documentoMetadadosSchema = z.object({ tipoDocumento: tipo, descricao });
export type DocumentoMetadados = z.output<typeof documentoMetadadosSchema>;

/** Campos de texto do envio. O arquivo é validado à parte (`validarArquivo`). */
export const documentoEnvioSchema = z
  .object({
    tipoDocumento: tipo,
    descricao,
    vinculo: z.enum(["imovel", "lancamento"], { message: "Escolha a que o documento se refere." }),
    imovelId: z.string().trim(),
    lancamentoId: z.string().trim(),
  })
  .superRefine((v, ctx) => {
    // Exatamente um vínculo: imóvel OU lançamento.
    if (v.vinculo === "imovel" && !/^[1-9]\d{0,15}$/.test(v.imovelId)) {
      ctx.addIssue({ code: "custom", path: ["imovelId"], message: "Escolha o imóvel." });
    }
    if (v.vinculo === "lancamento" && !UUID_RE.test(v.lancamentoId)) {
      ctx.addIssue({ code: "custom", path: ["lancamentoId"], message: "Escolha o lançamento." });
    }
  })
  .transform((v) => ({
    tipoDocumento: v.tipoDocumento,
    descricao: v.descricao,
    vinculo: v.vinculo === "imovel" ? { imovelId: Number(v.imovelId) } : { lancamentoId: v.lancamentoId.toLowerCase() },
  }));

export type DocumentoEnvioValues = z.input<typeof documentoEnvioSchema>;

/** Validação do arquivo no navegador e de novo no servidor. */
export function validarArquivo(f: { name: string; size: number; type: string } | null | undefined): string | null {
  if (!f || f.size === 0) return "Escolha um arquivo.";
  if (!(f.type in FORMATOS_ACEITOS)) return "Formato não aceito. Use PDF, JPG ou PNG.";
  if (f.size > LIMITE_ENVIO_BYTES) {
    return `O arquivo ultrapassa o limite de ${formatBytes(LIMITE_ENVIO_BYTES)} por envio neste site (limite da plataforma de hospedagem). A API aceita até 10 MB, mas o envio passa pelo servidor do site.`;
  }
  if (!f.name.trim() || f.name.length > 255) return "Nome do arquivo inválido.";
  return null;
}
