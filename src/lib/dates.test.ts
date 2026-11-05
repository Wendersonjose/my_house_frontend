import { describe, expect, it } from "vitest";

import {
  competenciaFromCivilDate,
  currentCompetencia,
  formatCompetencia,
  isCivilDate,
  parseCompetencia,
  shiftCompetencia,
} from "./dates";

describe("datas civis", () => {
  it("valida LocalDate AAAA-MM-DD sem conversão de fuso", () => {
    expect(isCivilDate("2026-10-01")).toBe(true);
    expect(isCivilDate("2028-02-29")).toBe(true);
    expect(isCivilDate("2026-02-29")).toBe(false);
    expect(isCivilDate("2026-13-01")).toBe(false);
    expect(isCivilDate("2026-10-01T00:00:00Z")).toBe(false);
  });

  it("extrai a competência do primeiro dia do mês", () => {
    expect(competenciaFromCivilDate("2026-01-01")).toBe("2026-01");
  });
});

describe("competências", () => {
  it("aceita somente AAAA-MM válido", () => {
    expect(parseCompetencia("2026-10")).toBe("2026-10");
    expect(parseCompetencia("2026-13")).toBeNull();
    expect(parseCompetencia("2026-1")).toBeNull();
    expect(parseCompetencia("../etc")).toBeNull();
    expect(parseCompetencia(undefined)).toBeNull();
  });

  it("navega entre meses atravessando anos", () => {
    expect(shiftCompetencia("2026-01", -1)).toBe("2025-12");
    expect(shiftCompetencia("2026-12", 1)).toBe("2027-01");
  });

  it("formata em português", () => {
    expect(formatCompetencia("2026-03")).toBe("março de 2026");
  });

  it("usa o fuso de Brasília para o mês corrente", () => {
    // 01/11/2026 01:30 UTC ainda é 31/10/2026 em São Paulo (UTC-3).
    expect(currentCompetencia(new Date("2026-11-01T01:30:00Z"))).toBe("2026-10");
    expect(currentCompetencia(new Date("2026-11-01T03:30:00Z"))).toBe("2026-11");
  });
});
