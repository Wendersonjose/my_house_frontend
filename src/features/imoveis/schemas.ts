import { z } from "zod";

import { DecimalLiteral } from "@/lib/api/json";
import { isCivilDate } from "@/lib/dates";
import { centsToDecimalString, centsToInputBR, parseBRLInput, type Cents } from "@/lib/money";

import { UFS, type Imovel } from "./types";

/**
 * Validação compartilhada (formulário e Server Action). Limites seguem as
 * colunas da tabela `imovel` (V1/V2): a API só declara @NotBlank na
 * descrição e @NotNull no valor; o restante é recusado pelo banco.
 */

/** NUMERIC(12,2) e NUMERIC(10,2), em centésimos. */
const MAX_VALOR = BigInt("999999999999");
const MAX_AREA = BigInt("9999999999");

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

function decimal({ max, obrigatorio, unidade }: { max: Cents; obrigatorio: boolean; unidade: "valor" | "area" }) {
  return z.string().transform((raw, ctx): Cents | null => {
    const v = raw.trim();
    if (v === "") {
      if (!obrigatorio) return null;
      ctx.addIssue({ code: "custom", message: "Informe o valor do imóvel." });
      return z.NEVER;
    }
    const n = parseBRLInput(v);
    if (n === null) {
      ctx.addIssue({ code: "custom", message: unidade === "area" ? "Informe a área como 250,00." : "Informe um valor como 350.000,00." });
      return z.NEVER;
    }
    if (n > max) {
      ctx.addIssue({ code: "custom", message: "Valor acima do limite aceito pela API." });
      return z.NEVER;
    }
    return n;
  });
}

const data = z
  .string()
  .trim()
  .refine((v) => v === "" || isCivilDate(v), "Informe uma data válida.")
  .transform((v) => (v === "" ? null : v));

export const imovelSchema = z.object({
  descricao: z.string().trim().min(1, "Informe a descrição.").max(150, "Use no máximo 150 caracteres."),
  tipoImovel: texto(100),
  matricula: texto(50),
  cnm: texto(50),
  cartorio: texto(200),
  cadastroMunicipal: texto(80),
  logradouro: texto(200),
  numero: texto(30),
  cidade: texto(100),
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || (UFS as readonly string[]).includes(v), "Escolha uma UF válida.")
    .transform((v) => (v === "" ? null : v)),
  lote: texto(30),
  quadra: texto(30),
  loteamento: texto(150),
  areaTerreno: decimal({ max: MAX_AREA, obrigatorio: false, unidade: "area" }),
  areaConstruida: decimal({ max: MAX_AREA, obrigatorio: false, unidade: "area" }),
  numeroHabiteSe: texto(50),
  dataHabiteSe: data,
  valorImovel: decimal({ max: MAX_VALOR, obrigatorio: true, unidade: "valor" }),
  valorFinanciado: decimal({ max: MAX_VALOR, obrigatorio: false, unidade: "valor" }),
  valorEntrada: decimal({ max: MAX_VALOR, obrigatorio: false, unidade: "valor" }),
  dataCompra: data,
  observacao: texto(2000),
});

export type ImovelFormValues = z.input<typeof imovelSchema>;
export type ImovelDados = z.output<typeof imovelSchema>;

export const CAMPOS_IMOVEL = Object.keys(imovelSchema.shape) as (keyof ImovelFormValues)[];
const DECIMAIS = new Set<keyof ImovelDados>(["areaTerreno", "areaConstruida", "valorImovel", "valorFinanciado", "valorEntrada"]);

const paraJson = (campo: keyof ImovelDados, v: ImovelDados[keyof ImovelDados]) =>
  v !== null && DECIMAIS.has(campo) ? new DecimalLiteral(centsToDecimalString(v as Cents)) : v;

/** DadosCadastroImovel: todos os campos, com `null` nos não informados. */
export function imovelCadastroPayload(v: ImovelDados): Record<string, unknown> {
  return Object.fromEntries(CAMPOS_IMOVEL.map((c) => [c, paraJson(c, v[c])]));
}

/**
 * DadosAtualizacaoImovel (PATCH). A API trata `null` como "manter o valor
 * atual", então só os campos alterados são enviados e um campo preenchido
 * não pode ser apagado: isso é informado no formulário em vez de ser
 * ignorado silenciosamente.
 */
export function imovelPatchPayload(
  novo: ImovelDados,
  atual: Imovel,
): { ok: true; body: Record<string, unknown> } | { ok: false; fieldErrors: Record<string, string> } {
  const body: Record<string, unknown> = {};
  const fieldErrors: Record<string, string> = {};
  for (const campo of CAMPOS_IMOVEL) {
    const antes = atual[campo] as ImovelDados[typeof campo];
    const depois = novo[campo];
    if (antes === depois) continue;
    if (depois === null) {
      fieldErrors[campo] = "A API não permite apagar um dado já informado. Corrija o valor ou mantenha o anterior.";
      continue;
    }
    body[campo] = paraJson(campo, depois);
  }
  return Object.keys(fieldErrors).length > 0 ? { ok: false, fieldErrors } : { ok: true, body };
}

const inputDecimal = (v: Cents | null) => (v === null ? "" : centsToInputBR(v));

export function imovelValoresIniciais(i: Imovel | null): ImovelFormValues {
  if (!i) return Object.fromEntries(CAMPOS_IMOVEL.map((c) => [c, ""])) as ImovelFormValues;
  return Object.fromEntries(
    CAMPOS_IMOVEL.map((c) => {
      const v = i[c];
      if (DECIMAIS.has(c)) return [c, inputDecimal(v as Cents | null)];
      return [c, v === null ? "" : String(v)];
    }),
  ) as ImovelFormValues;
}
