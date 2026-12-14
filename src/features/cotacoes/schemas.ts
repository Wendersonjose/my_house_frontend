import { z } from "zod";

import { DecimalLiteral } from "@/lib/api/json";
import { isCivilDate } from "@/lib/dates";
import { centsToDecimalString, centsToInputBR, parseBRLInput, type Cents } from "@/lib/money";
import { milesimosToDecimalString, milesimosToInputBR, parseQuantidadeBR, subtotalPrevisto, type Milesimos } from "@/lib/quantidade";

import type { Cotacao, CotacaoItem } from "./types";

/**
 * Validação compartilhada (formulário e Server Action) com os limites dos
 * DTOs do backend (main 6585d02):
 * - cotação: fornecedorId obrigatório (só no cadastro), numeroOrcamento ≤ 60,
 *   dataCotacao obrigatória, observação TEXT (limitada aqui a 5000);
 * - item: descrição 1–200, marca ≤ 100, unidade 1–20, quantidade > 0 com
 *   @Digits(9, 3), valor unitário ≥ 0 com @Digits(12, 2) e subtotal
 *   ≤ 999.999.999.999,99;
 * - fornecedor: nome 1–150, telefone ≤ 30, e-mail válido ≤ 150.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 999.999.999.999,99 em centavos. */
export const LIMITE_MONETARIO = BigInt("99999999999999");
/** 999.999.999,999 em milésimos. */
const MAX_QUANTIDADE = BigInt("999999999999");

/**
 * Limite adotado pelo site para `observacao` de cotação e de fornecedor. A API
 * guarda TEXT sem limite no DTO (pendência registrada no backend).
 */
export const LIMITE_OBSERVACAO = 5000;

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max.toLocaleString("pt-BR")} caracteres.`)
    .transform((v) => (v === "" ? null : v));

const dataObrigatoria = z
  .string()
  .trim()
  .refine((v) => isCivilDate(v), "Informe a data da cotação.");

// ---------- cotação ----------

export const cotacaoSchema = z.object({
  fornecedorId: z
    .string()
    .trim()
    .refine((v) => UUID_RE.test(v), "Escolha o fornecedor.")
    .transform((v) => v.toLowerCase()),
  numeroOrcamento: textoOpcional(60),
  dataCotacao: dataObrigatoria,
  observacao: textoOpcional(LIMITE_OBSERVACAO),
});

/** Na edição o fornecedor não muda (o PUT da API não aceita fornecedorId). */
export const cotacaoAtualizacaoSchema = cotacaoSchema.omit({ fornecedorId: true });

export type CotacaoFormValues = z.input<typeof cotacaoSchema>;
export type CotacaoDados = z.output<typeof cotacaoSchema>;
export type CotacaoAtualizacaoDados = z.output<typeof cotacaoAtualizacaoSchema>;
export const CAMPOS_COTACAO = Object.keys(cotacaoSchema.shape) as (keyof CotacaoFormValues)[];

/** DadosCadastroCotacao. O valor total é sempre calculado pela API. */
export const cadastroCotacaoPayload = (v: CotacaoDados) => ({
  fornecedorId: v.fornecedorId,
  numeroOrcamento: v.numeroOrcamento,
  dataCotacao: v.dataCotacao,
  observacao: v.observacao,
});

/** DadosAtualizacaoCotacao. */
export const atualizacaoCotacaoPayload = (v: CotacaoAtualizacaoDados) => ({
  numeroOrcamento: v.numeroOrcamento,
  dataCotacao: v.dataCotacao,
  observacao: v.observacao,
});

export function valoresIniciaisCotacao(c: Cotacao | null, hoje: string, fornecedorPadrao = ""): CotacaoFormValues {
  if (!c) return { fornecedorId: fornecedorPadrao, numeroOrcamento: "", dataCotacao: hoje, observacao: "" };
  return { fornecedorId: c.fornecedorId, numeroOrcamento: c.numeroOrcamento ?? "", dataCotacao: c.dataCotacao, observacao: c.observacao ?? "" };
}

// ---------- item ----------

const quantidade = z.string().transform((raw, ctx): Milesimos => {
  const v = raw.trim();
  if (v.startsWith("-")) {
    ctx.addIssue({ code: "custom", message: "A quantidade deve ser maior que zero." });
    return z.NEVER;
  }
  const q = parseQuantidadeBR(v);
  if (q === null) {
    ctx.addIssue({ code: "custom", message: v === "" ? "Informe a quantidade." : "Use até 3 casas decimais, como 2,5." });
    return z.NEVER;
  }
  if (q <= BigInt(0)) {
    ctx.addIssue({ code: "custom", message: "A quantidade deve ser maior que zero." });
    return z.NEVER;
  }
  if (q > MAX_QUANTIDADE) {
    ctx.addIssue({ code: "custom", message: "Quantidade acima do limite aceito pela API." });
    return z.NEVER;
  }
  return q;
});

const valorUnitario = z.string().transform((raw, ctx): Cents => {
  const v = raw.trim();
  if (v.startsWith("-")) {
    ctx.addIssue({ code: "custom", message: "O valor unitário não pode ser negativo." });
    return z.NEVER;
  }
  const c = parseBRLInput(v);
  if (c === null) {
    ctx.addIssue({ code: "custom", message: v === "" ? "Informe o valor unitário." : "Informe um valor como 4,00." });
    return z.NEVER;
  }
  if (c > LIMITE_MONETARIO) {
    ctx.addIssue({ code: "custom", message: "Valor acima do limite aceito pela API." });
    return z.NEVER;
  }
  return c;
});

export const itemSchema = z
  .object({
    descricao: z.string().trim().min(1, "Informe a descrição.").max(200, "Use no máximo 200 caracteres."),
    marca: textoOpcional(100),
    unidade: z.string().trim().min(1, "Informe a unidade.").max(20, "Use no máximo 20 caracteres."),
    quantidade,
    valorUnitario,
  })
  .superRefine((v, ctx) => {
    if (subtotalPrevisto(v.quantidade, v.valorUnitario) > LIMITE_MONETARIO) {
      ctx.addIssue({ code: "custom", path: ["valorUnitario"], message: "O subtotal do item excede o limite aceito pela API." });
    }
  });

export type ItemFormValues = z.input<typeof itemSchema>;
export type ItemDados = z.output<typeof itemSchema>;
export const CAMPOS_ITEM = ["descricao", "marca", "unidade", "quantidade", "valorUnitario"] as const satisfies readonly (keyof ItemFormValues)[];

/** DadosCadastroCotacaoItem / DadosAtualizacaoCotacaoItem (mesmo formato). Decimais enviados como número JSON exato. */
export const itemPayload = (v: ItemDados) => ({
  descricao: v.descricao,
  marca: v.marca,
  unidade: v.unidade,
  quantidade: new DecimalLiteral(milesimosToDecimalString(v.quantidade)),
  valorUnitario: new DecimalLiteral(centsToDecimalString(v.valorUnitario)),
});

export function valoresIniciaisItem(i: CotacaoItem | null): ItemFormValues {
  if (!i) return { descricao: "", marca: "", unidade: "UN", quantidade: "", valorUnitario: "" };
  return {
    descricao: i.descricao,
    marca: i.marca ?? "",
    unidade: i.unidade,
    quantidade: milesimosToInputBR(i.quantidade),
    valorUnitario: centsToInputBR(i.valorUnitario),
  };
}

// ---------- fornecedor ----------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const fornecedorSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome do fornecedor.").max(150, "Use no máximo 150 caracteres."),
  telefone: textoOpcional(30),
  email: textoOpcional(150).refine((v) => v === null || EMAIL_RE.test(v), "Informe um e-mail válido."),
  observacao: textoOpcional(LIMITE_OBSERVACAO),
});

export type FornecedorFormValues = z.input<typeof fornecedorSchema>;
export type FornecedorDados = z.output<typeof fornecedorSchema>;
export const CAMPOS_FORNECEDOR = Object.keys(fornecedorSchema.shape) as (keyof FornecedorFormValues)[];
export const FORNECEDOR_VAZIO: FornecedorFormValues = { nome: "", telefone: "", email: "", observacao: "" };

/** DadosCadastroFornecedor. */
export const fornecedorPayload = (v: FornecedorDados) => ({ nome: v.nome, telefone: v.telefone, email: v.email, observacao: v.observacao });
