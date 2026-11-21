import { z } from "zod";

import { DecimalLiteral } from "@/lib/api/json";
import { isCivilDate } from "@/lib/dates";
import { centsToDecimalString, centsToInputBR, parseBRLInput, type Cents } from "@/lib/money";

import { PRIORIDADES_MANUTENCAO, TIPOS_MANUTENCAO, type Manutencao } from "./types";

/**
 * Validação compartilhada (formulário e Server Action), com os limites de
 * DadosCadastroManutencao / DadosAtualizacaoManutencao e da tabela (V8):
 * título 1–150, ambiente ≤100, valor ≥ 0 com @Digits(12, 2) / NUMERIC(14,2).
 */

/** 999.999.999.999,99 em centavos. */
const MAX_VALOR = BigInt("99999999999999");

const textoOpcional = (max?: number) => {
  const base = z.string().trim();
  return (max ? base.max(max, `Use no máximo ${max} caracteres.`) : base.max(5000, "Texto longo demais.")).transform((v) => (v === "" ? null : v));
};

const valor = z.string().transform((raw, ctx): Cents | null => {
  const v = raw.trim();
  if (v === "") return null;
  if (v.startsWith("-")) {
    ctx.addIssue({ code: "custom", message: "O valor estimado não pode ser negativo." });
    return z.NEVER;
  }
  const c = parseBRLInput(v);
  if (c === null) {
    ctx.addIssue({ code: "custom", message: "Informe um valor como 1.250,00." });
    return z.NEVER;
  }
  if (c > MAX_VALOR) {
    ctx.addIssue({ code: "custom", message: "Valor acima do limite aceito pela API." });
    return z.NEVER;
  }
  return c;
});

export const manutencaoSchema = z.object({
  imovelId: z
    .string()
    .trim()
    .refine((v) => /^[1-9]\d{0,15}$/.test(v), "Escolha o imóvel.")
    .transform(Number),
  titulo: z.string().trim().min(1, "Informe o título.").max(150, "Use no máximo 150 caracteres."),
  descricao: textoOpcional(),
  ambiente: textoOpcional(100),
  tipo: z.enum(TIPOS_MANUTENCAO, { message: "Escolha o tipo." }),
  prioridade: z.enum(PRIORIDADES_MANUTENCAO, { message: "Escolha a prioridade." }),
  valorEstimado: valor,
  dataPrevista: z
    .string()
    .trim()
    .refine((v) => v === "" || isCivilDate(v), "Informe uma data válida.")
    .transform((v) => (v === "" ? null : v)),
  observacao: textoOpcional(),
});

export type ManutencaoFormValues = z.input<typeof manutencaoSchema>;
export type ManutencaoDados = z.output<typeof manutencaoSchema>;
export const CAMPOS_MANUTENCAO = Object.keys(manutencaoSchema.shape) as (keyof ManutencaoFormValues)[];

const decimal = (v: Cents | null) => (v === null ? null : new DecimalLiteral(centsToDecimalString(v)));

/** DadosCadastroManutencao. Status, datas de início/conclusão e versão são do backend. */
export function cadastroPayload(v: ManutencaoDados) {
  return {
    imovelId: v.imovelId,
    titulo: v.titulo,
    descricao: v.descricao,
    ambiente: v.ambiente,
    tipo: v.tipo,
    prioridade: v.prioridade,
    valorEstimado: decimal(v.valorEstimado),
    dataPrevista: v.dataPrevista,
    observacao: v.observacao,
  };
}

/** DadosAtualizacaoManutencao (PUT com todos os campos editáveis; o imóvel não muda). */
export function atualizacaoPayload(v: ManutencaoDados) {
  return {
    titulo: v.titulo,
    descricao: v.descricao,
    ambiente: v.ambiente,
    tipo: v.tipo,
    prioridade: v.prioridade,
    valorEstimado: decimal(v.valorEstimado),
    dataPrevista: v.dataPrevista,
    observacao: v.observacao,
  };
}

export function valoresIniciais(m: Manutencao | null, imovelPadrao: number | null = null): ManutencaoFormValues {
  if (!m) {
    return {
      imovelId: imovelPadrao === null ? "" : String(imovelPadrao),
      titulo: "",
      descricao: "",
      ambiente: "",
      tipo: "PREVENTIVA",
      prioridade: "MEDIA",
      valorEstimado: "",
      dataPrevista: "",
      observacao: "",
    };
  }
  return {
    imovelId: String(m.imovelId),
    titulo: m.titulo,
    descricao: m.descricao ?? "",
    ambiente: m.ambiente ?? "",
    tipo: m.tipo,
    prioridade: m.prioridade,
    valorEstimado: m.valorEstimado === null ? "" : centsToInputBR(m.valorEstimado),
    dataPrevista: m.dataPrevista ?? "",
    observacao: m.observacao ?? "",
  };
}
