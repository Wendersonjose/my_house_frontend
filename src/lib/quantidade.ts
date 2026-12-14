import type { Cents } from "./money";

/**
 * Quantidades com até 3 casas decimais em milésimos inteiros (bigint), sem
 * ponto flutuante. Espelha NUMERIC(12,3) / @Digits(integer = 9, fraction = 3)
 * dos itens de cotação no backend.
 */

export type Milesimos = bigint;

const MIL = BigInt(1000);
const DECIMAL_RE = /^(-)?(\d+)(?:\.(\d+))?$/;

/** Texto decimal da API ("240.000", "1.5") → milésimos. Casas além da 3ª só se forem zero. */
export function decimalToMilesimos(source: string): Milesimos | null {
  const match = DECIMAL_RE.exec(source.trim());
  if (!match) return null;
  const [, sign, intPart, fracRaw = ""] = match;
  const extra = fracRaw.slice(3);
  if (extra && /[^0]/.test(extra)) return null;
  const v = BigInt(intPart) * MIL + BigInt(fracRaw.slice(0, 3).padEnd(3, "0"));
  return sign ? -v : v;
}

/** Milésimos → texto decimal para a API ("240.000"). */
export function milesimosToDecimalString(q: Milesimos): string {
  const negative = q < BigInt(0);
  const abs = negative ? -q : q;
  return `${negative ? "-" : ""}${(abs / MIL).toString()}.${(abs % MIL).toString().padStart(3, "0")}`;
}

/**
 * Quantidade digitada no formato brasileiro → milésimos. Aceita "240",
 * "1,5", "1.234,567". Rejeita negativos, mais de 3 casas e separadores de
 * milhar mal posicionados. Inválida → null.
 */
export function parseQuantidadeBR(raw: string): Milesimos | null {
  const value = raw.trim();
  if (!value) return null;
  const match = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,3}))?$/.exec(value);
  if (!match) return null;
  const inteiro = match[1].replace(/\./g, "");
  return decimalToMilesimos(match[2] ? `${inteiro}.${match[2]}` : inteiro);
}

const quantidadeBR = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 3 });

/** Milésimos → "240", "1,5", "1.234,567" (sem zeros à direita). */
export function formatQuantidadeBR(q: Milesimos): string {
  return quantidadeBR.format(milesimosToDecimalString(q) as Intl.StringNumericLiteral);
}

/** Milésimos → texto para campo de formulário ("1234,5"). */
export function milesimosToInputBR(q: Milesimos): string {
  return milesimosToDecimalString(q).replace(/\.?0+$/, "").replace(".", ",");
}

/**
 * Prévia do subtotal: ROUND(quantidade × valor unitário, 2), como a coluna
 * gerada da tabela fin_cotacao_item (arredondamento meio para cima; valores
 * não negativos). A fonte oficial continua sendo o subtotal da API.
 */
export function subtotalPrevisto(quantidade: Milesimos, valorUnitario: Cents): Cents {
  return (quantidade * valorUnitario + MIL / BigInt(2)) / MIL;
}
