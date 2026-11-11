/**
 * Datas civis (LocalDate do Java, "AAAA-MM-DD") e competências ("AAAA-MM").
 * Nada aqui converte datas civis em instantes UTC: a manipulação é feita
 * sobre ano/mês/dia inteiros.
 */

export type Competencia = `${number}-${number}`;

const CIVIL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const COMPETENCIA_RE = /^(\d{4})-(\d{2})$/;

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isCivilDate(value: string): boolean {
  const match = CIVIL_DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

export function parseCompetencia(value: string | undefined | null): Competencia | null {
  if (!value) return null;
  const match = COMPETENCIA_RE.exec(value);
  if (!match) return null;
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return value as Competencia;
}

/** "2026-10-01" → "2026-10". Pressupõe data civil válida. */
export function competenciaFromCivilDate(date: string): Competencia {
  return date.slice(0, 7) as Competencia;
}

export function shiftCompetencia(competencia: Competencia, delta: number): Competencia {
  const [y, m] = competencia.split("-").map(Number);
  const index = y * 12 + (m - 1) + delta;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}` as Competencia;
}

/** "2026-10" → "outubro de 2026" */
export function formatCompetencia(competencia: Competencia): string {
  const [y, m] = competencia.split("-").map(Number);
  return `${MESES[m - 1]} de ${y}`;
}

/** "2026-10" → "out. 2026" (rótulo curto) */
export function formatCompetenciaCurta(competencia: Competencia): string {
  const [y, m] = competencia.split("-").map(Number);
  return `${MESES[m - 1].slice(0, 3)}. ${y}`;
}

/** Competência corrente no fuso informado (padrão: horário de Brasília). */
export function currentCompetencia(
  now: Date,
  timeZone = "America/Sao_Paulo",
): Competencia {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  return `${year}-${month}` as Competencia;
}

/** LocalDate "2026-10-05" → "05/10/2026", sem converter para instante. Inválida → null. */
export function formatCivilDate(date: string | null | undefined): string | null {
  if (!date || !isCivilDate(date)) return null;
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

/** "05/10/2026" → "2026-10-05" (entrada de formulário). Inválida → null. */
export function parseCivilDateBR(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  return isCivilDate(iso) ? iso : null;
}

/**
 * Timestamp de auditoria (Instant do Java, ISO 8601 com fuso) →
 * "05/10/2026 14:03" no horário de Brasília. Diferente de datas civis:
 * aqui a conversão de fuso é correta, pois o valor é um instante.
 */
export function formatInstant(
  iso: string | null | undefined,
  timeZone = "America/Sao_Paulo",
): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}T.+(Z|[+-]\d{2}:\d{2})$/.test(iso)) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(date)
    .replace(",", "");
}

/** Data civil de hoje no fuso informado (padrão: horário de Brasília). */
export function currentCivilDate(now: Date, timeZone = "America/Sao_Paulo"): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
