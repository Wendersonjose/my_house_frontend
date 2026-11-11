import { z } from "zod";

import { DecimalLiteral } from "@/lib/api/json";
import { isCivilDate, parseCompetencia } from "@/lib/dates";
import { centsToDecimalString, parseBRLInput, type Cents } from "@/lib/money";

import { STATUS_LANCAMENTO, TIPOS_CATEGORIA, TIPOS_CONTA } from "./types";

/**
 * Validações compartilhadas: o formulário (cliente) e a Server Action
 * (servidor) usam o mesmo schema. Os limites seguem o Bean Validation dos
 * DTOs; a API continua sendo a autoridade final.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** @Digits(integer = 12, fraction = 2) */
const MAX_CENTS = BigInt("99999999999999");

const nomeCategoria = z
  .string()
  .trim()
  .min(1, "Informe o nome.")
  .max(100, "Use no máximo 100 caracteres.");

/** Valor em reais digitado no formato brasileiro (ex.: 1.234,56). */
function moeda(opts: { allowNegative: boolean; min?: Cents; optional: true }): z.ZodPipe<z.ZodString, z.ZodTransform<Cents | null, string>>;
function moeda(opts: { allowNegative: boolean; min?: Cents; optional?: false }): z.ZodPipe<z.ZodString, z.ZodTransform<Cents, string>>;
function moeda({ allowNegative, min, optional }: { allowNegative: boolean; min?: Cents; optional?: boolean }) {
  return z.string().transform((raw, ctx): Cents | null => {
    const value = raw.trim();
    if (optional && value === "") return null;
    const negative = allowNegative && value.startsWith("-");
    const cents = parseBRLInput(negative ? value.slice(1) : value);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Informe um valor como 1.234,56." });
      return z.NEVER;
    }
    if (cents > MAX_CENTS) {
      ctx.addIssue({ code: "custom", message: "Valor acima do limite aceito pela API." });
      return z.NEVER;
    }
    if (min !== undefined && cents < min) {
      ctx.addIssue({ code: "custom", message: "O valor deve ser de pelo menos R$ 0,01." });
      return z.NEVER;
    }
    return negative ? -cents : cents;
  });
}

const dataCivil = (mensagem: string) => z.string().trim().refine((v) => isCivilDate(v), mensagem);

const dataCivilOpcional = z
  .string()
  .trim()
  .refine((v) => v === "" || isCivilDate(v), "Informe uma data válida.")
  .transform((v) => (v === "" ? null : v));

export const decimalFromCents = (cents: Cents) => new DecimalLiteral(centsToDecimalString(cents));

// ---------------------------------------------------------------- Categorias

export const categoriaCriarSchema = z.object({
  nome: nomeCategoria,
  tipo: z.enum(TIPOS_CATEGORIA, { message: "Escolha receita ou despesa." }),
});

export const categoriaRenomearSchema = z.object({ nome: nomeCategoria });

/** DadosCadastroCategoria */
export const categoriaCriarPayload = (v: z.output<typeof categoriaCriarSchema>) => ({ nome: v.nome, tipo: v.tipo });
/** DadosAtualizacaoCategoria */
export const categoriaRenomearPayload = (v: z.output<typeof categoriaRenomearSchema>) => ({ nome: v.nome });

// ---------------------------------------------------------------- Contas

export const contaCriarSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome.").max(100, "Use no máximo 100 caracteres."),
  tipo: z.enum(TIPOS_CONTA, { message: "Escolha o tipo da conta." }),
  saldoInicial: moeda({ allowNegative: true, optional: true }),
  dataSaldoInicial: dataCivilOpcional,
});

/**
 * DadosCadastroConta. Saldo vazio é omitido (a API usa R$ 0,00). A data vazia
 * vira `hojeCivil` (horário de Brasília), enviada explicitamente: o backend
 * usaria LocalDate.now() no fuso do servidor, que pode ser o dia seguinte.
 */
export function contaCriarPayload(v: z.output<typeof contaCriarSchema>, hojeCivil: string) {
  return {
    nome: v.nome,
    tipo: v.tipo,
    ...(v.saldoInicial !== null ? { saldoInicial: decimalFromCents(v.saldoInicial) } : {}),
    dataSaldoInicial: v.dataSaldoInicial ?? hojeCivil,
  };
}

// ---------------------------------------------------------------- Lançamentos

export const lancamentoSchema = z
  .object({
    tipo: z.enum(TIPOS_CATEGORIA, { message: "Escolha receita ou despesa." }),
    descricao: z.string().trim().min(1, "Informe a descrição.").max(240, "Use no máximo 240 caracteres."),
    valor: moeda({ allowNegative: false, min: BigInt(1) }),
    contaId: z.string().regex(UUID_RE, "Escolha uma conta."),
    categoriaId: z.string().regex(UUID_RE, "Escolha uma categoria."),
    competencia: z
      .string()
      .refine((v) => parseCompetencia(v) !== null, "Informe o mês de competência.")
      .transform((v) => `${v}-01`),
    vencimento: dataCivil("Informe o vencimento."),
    status: z.enum(STATUS_LANCAMENTO, { message: "Escolha a situação." }),
    efetivadoEm: dataCivilOpcional,
    imovelId: z
      .string()
      .trim()
      .refine((v) => v === "" || /^[1-9]\d{0,15}$/.test(v), "Imóvel inválido.")
      .transform((v) => (v === "" ? null : Number(v))),
    observacao: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v)),
  })
  .superRefine((v, ctx) => {
    // Mesma regra do LancamentoService e da constraint ck_fin_lancamento_efetivacao.
    if (v.status === "EFETIVADO" && v.efetivadoEm === null) {
      ctx.addIssue({ code: "custom", path: ["efetivadoEm"], message: "Informe a data em que foi pago ou recebido." });
    }
    if (v.status !== "EFETIVADO" && v.efetivadoEm !== null) {
      ctx.addIssue({ code: "custom", path: ["efetivadoEm"], message: "Só lançamentos efetivados têm data de pagamento." });
    }
  });

export type LancamentoFormValues = z.input<typeof lancamentoSchema>;

/** DadosCadastroLancamento (usado no POST e no PUT, que exige o DTO completo). */
export function lancamentoPayload(v: z.output<typeof lancamentoSchema>) {
  return {
    contaId: v.contaId,
    categoriaId: v.categoriaId,
    tipo: v.tipo,
    descricao: v.descricao,
    valor: decimalFromCents(v.valor),
    competencia: v.competencia,
    vencimento: v.vencimento,
    status: v.status,
    efetivadoEm: v.efetivadoEm,
    imovelId: v.imovelId,
    observacao: v.observacao,
  };
}

// ---------------------------------------------------------------- Pagamento

export const pagamentoSchema = z.object({ dataPagamento: dataCivil("Informe a data do pagamento.") });

/** DadosPagamentoLancamento (PATCH …/lancamentos/{id}/pagar). */
export const pagamentoPayload = (v: z.output<typeof pagamentoSchema>) => ({ dataPagamento: v.dataPagamento });
