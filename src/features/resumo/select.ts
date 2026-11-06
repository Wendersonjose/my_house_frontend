import { shiftCompetencia, type Competencia } from "@/lib/dates";

import type { ResumoCompetencia } from "./types";

/** Seleciona a competência pedida na lista devolvida pela API. */
export function selectCompetencia(
  resumos: ResumoCompetencia[],
  competencia: Competencia,
): ResumoCompetencia | null {
  return resumos.find((r) => r.competencia === competencia) ?? null;
}

/** Opções do seletor: competências com dados + mês atual + selecionado, em ordem decrescente. */
export function buildCompetenciaOptions(
  resumos: ResumoCompetencia[],
  atual: Competencia,
  selecionada: Competencia,
): Competencia[] {
  const set = new Set<Competencia>([atual, selecionada, shiftCompetencia(atual, 1)]);
  for (const r of resumos) set.add(r.competencia);
  return [...set].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}
