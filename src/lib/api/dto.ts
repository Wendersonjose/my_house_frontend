import { isCivilDate } from "@/lib/dates";
import { decimalToCents, type Cents } from "@/lib/money";

import { DecimalLiteral, isJsonObject, type JsonValue } from "./json";

/**
 * Leitores de DTO do Spring. Cada função valida o tipo exato esperado e lança
 * `DtoError` quando a resposta sai do contrato; o chamador converte isso em
 * `invalid_response` e não exibe dados parciais.
 */

export class DtoError extends Error {}

export type JsonObject = { [key: string]: JsonValue };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INSTANT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

export function asObject(value: JsonValue | undefined): JsonObject {
  if (!isJsonObject(value)) throw new DtoError("objeto esperado");
  return value;
}

export function asArray(value: JsonValue | undefined): JsonValue[] {
  if (!Array.isArray(value)) throw new DtoError("lista esperada");
  return value;
}

export function readString(o: JsonObject, key: string): string {
  const v = o[key];
  if (typeof v !== "string") throw new DtoError(`${key}: texto esperado`);
  return v;
}

export function readOptionalString(o: JsonObject, key: string): string | null {
  const v = o[key];
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") throw new DtoError(`${key}: texto esperado`);
  return v;
}

export function readUuid(o: JsonObject, key: string): string {
  const v = readString(o, key);
  if (!UUID_RE.test(v)) throw new DtoError(`${key}: UUID esperado`);
  return v.toLowerCase();
}

export function readOptionalUuid(o: JsonObject, key: string): string | null {
  const v = readOptionalString(o, key);
  if (v === null) return null;
  if (!UUID_RE.test(v)) throw new DtoError(`${key}: UUID esperado`);
  return v.toLowerCase();
}

export function readBoolean(o: JsonObject, key: string): boolean {
  const v = o[key];
  if (typeof v !== "boolean") throw new DtoError(`${key}: booleano esperado`);
  return v;
}

export function readEnum<T extends string>(o: JsonObject, key: string, values: readonly T[]): T {
  const v = readString(o, key);
  if (!values.includes(v as T)) throw new DtoError(`${key}: valor fora do enum`);
  return v as T;
}

/** BigDecimal → centavos. `null`/ausente → null (nunca zero). */
export function readOptionalCents(o: JsonObject, key: string): Cents | null {
  const v = o[key];
  if (v === undefined || v === null) return null;
  const source = v instanceof DecimalLiteral ? v.source : typeof v === "string" ? v : null;
  const cents = source === null ? null : decimalToCents(source);
  if (cents === null) throw new DtoError(`${key}: decimal esperado`);
  return cents;
}

export function readCents(o: JsonObject, key: string): Cents {
  const v = readOptionalCents(o, key);
  if (v === null) throw new DtoError(`${key}: decimal obrigatório`);
  return v;
}

/** Long do Java → número inteiro seguro (ids de imóvel). */
export function readOptionalLong(o: JsonObject, key: string): number | null {
  const v = o[key];
  if (v === undefined || v === null) return null;
  if (!(v instanceof DecimalLiteral) || !/^\d+$/.test(v.source)) throw new DtoError(`${key}: inteiro esperado`);
  const n = Number(v.source);
  if (!Number.isSafeInteger(n)) throw new DtoError(`${key}: inteiro fora do limite seguro`);
  return n;
}

export function readLong(o: JsonObject, key: string): number {
  const v = readOptionalLong(o, key);
  if (v === null) throw new DtoError(`${key}: inteiro obrigatório`);
  return v;
}

/** LocalDate "AAAA-MM-DD" (data civil). */
export function readOptionalCivilDate(o: JsonObject, key: string): string | null {
  const v = readOptionalString(o, key);
  if (v === null) return null;
  if (!isCivilDate(v)) throw new DtoError(`${key}: data civil esperada`);
  return v;
}

export function readCivilDate(o: JsonObject, key: string): string {
  const v = readOptionalCivilDate(o, key);
  if (v === null) throw new DtoError(`${key}: data obrigatória`);
  return v;
}

/** Instant do Java (ISO 8601 com fuso). */
export function readOptionalInstant(o: JsonObject, key: string): string | null {
  const v = readOptionalString(o, key);
  if (v === null) return null;
  if (!INSTANT_RE.test(v)) throw new DtoError(`${key}: instante esperado`);
  return v;
}

/** Executa um parser e converte qualquer `DtoError` em `null`. */
export function safeParse<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch (error) {
    if (error instanceof DtoError) return null;
    throw error;
  }
}
