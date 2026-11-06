import { DecimalLiteral, isJsonObject, type JsonValue } from "@/lib/api/json";
import { competenciaFromCivilDate, isCivilDate } from "@/lib/dates";
import { decimalToCents, type Cents } from "@/lib/money";

import type { ResumoCompetencia } from "./types";

const VALOR_KEYS = [
  "receitasEfetivadas",
  "despesasEfetivadas",
  "receitasPrevistas",
  "despesasPrevistas",
] as const;

/** `undefined` = formato inválido; `null` = ausente na resposta. */
function parseValor(value: JsonValue | undefined): Cents | null | undefined {
  if (value === undefined || value === null) return null;
  if (value instanceof DecimalLiteral) return decimalToCents(value.source) ?? undefined;
  if (typeof value === "string") return decimalToCents(value) ?? undefined;
  return undefined;
}

/**
 * Valida a resposta de GET /familias/{familiaId}/financas/resumo.
 * Retorna null se algum item estiver fora do contrato ou pertencer a outra família.
 */
export function parseResumoList(data: JsonValue | undefined, familiaId: string): ResumoCompetencia[] | null {
  if (!Array.isArray(data)) return null;
  const result: ResumoCompetencia[] = [];
  for (const item of data) {
    if (!isJsonObject(item)) return null;
    const { familiaId: fid, mesReferencia } = item;
    if (typeof fid !== "string" || fid.toLowerCase() !== familiaId.toLowerCase()) return null;
    if (typeof mesReferencia !== "string" || !isCivilDate(mesReferencia)) return null;

    const valores = {} as Record<(typeof VALOR_KEYS)[number], Cents | null>;
    for (const key of VALOR_KEYS) {
      const parsed = parseValor(item[key]);
      if (parsed === undefined) return null;
      valores[key] = parsed;
    }

    result.push({
      familiaId: fid,
      mesReferencia,
      competencia: competenciaFromCivilDate(mesReferencia),
      ...valores,
    });
  }
  return result;
}
