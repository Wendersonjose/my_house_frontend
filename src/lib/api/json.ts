/**
 * Faz o parse de JSON preservando números como texto exato.
 *
 * O Spring serializa BigDecimal como número JSON (ex.: 1234.10). Um
 * JSON.parse comum converteria o valor em ponto flutuante. Aqui usamos o
 * acesso ao texto-fonte do reviver (Node.js >= 21 / V8 11.4+) para manter a
 * representação decimal original, convertida depois em centavos inteiros.
 */

export type JsonValue =
  | string
  | boolean
  | null
  | DecimalLiteral
  | JsonValue[]
  | { [key: string]: JsonValue };

const DECIMAL_SOURCE_RE = /^-?\d+(\.\d+)?$/;

type JsonWithRaw = typeof JSON & { rawJSON?: (text: string) => unknown };

/**
 * Número JSON preservado como texto-fonte. Na escrita (JSON.stringify),
 * vira um número JSON com o mesmo texto via `JSON.rawJSON` (Node.js >= 21),
 * sem passar por ponto flutuante: "1234.50" é enviado como 1234.50.
 */
export class DecimalLiteral {
  constructor(readonly source: string) {}
  toString() {
    return this.source;
  }
  toJSON(): unknown {
    const rawJSON = (JSON as JsonWithRaw).rawJSON;
    if (!rawJSON) throw new Error("Runtime sem JSON.rawJSON; use Node.js >= 22.");
    if (!DECIMAL_SOURCE_RE.test(this.source)) throw new Error("Decimal inválido para serialização.");
    return rawJSON(this.source);
  }
}

type ReviverContext = { source?: string } | undefined;

export function parseJsonPreservingNumbers(text: string): JsonValue {
  return JSON.parse(text, function reviver(
    this: unknown,
    _key: string,
    value: unknown,
    context?: ReviverContext,
  ) {
    if (typeof value === "number") {
      if (!context || typeof context.source !== "string") {
        throw new Error(
          "Runtime sem suporte a JSON.parse com texto-fonte; use Node.js >= 22.",
        );
      }
      return new DecimalLiteral(context.source);
    }
    return value;
  } as (this: unknown, key: string, value: unknown) => unknown) as JsonValue;
}

export function isJsonObject(
  value: JsonValue | undefined,
): value is { [key: string]: JsonValue } {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof DecimalLiteral)
  );
}
