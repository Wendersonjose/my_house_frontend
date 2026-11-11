/**
 * Valores monetários em centavos inteiros (bigint), sem ponto flutuante.
 * A entrada é sempre o texto decimal recebido da API (ex.: "1234.50").
 */

export type Cents = bigint;

const DECIMAL_RE = /^(-)?(\d+)(?:\.(\d+))?$/;

/** Converte texto decimal em centavos. Retorna null se o formato for inválido
 * ou se houver casas além dos centavos diferentes de zero. */
export function decimalToCents(source: string): Cents | null {
  const match = DECIMAL_RE.exec(source.trim());
  if (!match) return null;
  const [, sign, intPart, fracRaw = ""] = match;
  const extra = fracRaw.slice(2);
  if (extra && /[^0]/.test(extra)) return null;
  const frac = fracRaw.slice(0, 2).padEnd(2, "0");
  const cents = BigInt(intPart) * BigInt(100) + BigInt(frac);
  return sign ? -cents : cents;
}

export function centsToDecimalString(cents: Cents): string {
  const negative = cents < BigInt(0);
  const abs = negative ? -cents : cents;
  const intPart = abs / BigInt(100);
  const frac = (abs % BigInt(100)).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${intPart.toString()}.${frac}`;
}

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formata centavos como BRL. Usa a string decimal exata (Intl aceita
 * StringNumericLiteral), evitando divisão em ponto flutuante. */
export function formatBRL(cents: Cents): string {
  return brl.format(centsToDecimalString(cents) as Intl.StringNumericLiteral);
}

export function subtractCents(a: Cents, b: Cents): Cents {
  return a - b;
}

/**
 * Entrada digitada em formato brasileiro → centavos. Aceita "1.234,56",
 * "1234,5", "R$ 10" e "0,01". Rejeita negativos, mais de 2 casas e
 * separadores de milhar mal posicionados. Inválida → null.
 */
export function parseBRLInput(raw: string): Cents | null {
  const value = raw.replace(/\s/g, " ").replace(/^\s*R\$\s*/i, "").trim();
  if (!value) return null;
  const match = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(value);
  if (!match) return null;
  const inteiro = match[1].replace(/\./g, "");
  return decimalToCents(match[2] ? `${inteiro}.${match[2]}` : inteiro);
}

/** Centavos → texto para campo de formulário no formato brasileiro ("-1234,56"). */
export function centsToInputBR(cents: Cents): string {
  return centsToDecimalString(cents).replace(".", ",");
}

const decimalBR = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Centésimos → número brasileiro com 2 casas ("1.234,50"), sem ponto flutuante. */
export function formatDecimalBR(hundredths: Cents): string {
  return decimalBR.format(centsToDecimalString(hundredths) as Intl.StringNumericLiteral);
}
