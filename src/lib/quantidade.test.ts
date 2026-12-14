import { describe, expect, it } from "vitest";

import {
  decimalToMilesimos,
  formatQuantidadeBR,
  milesimosToDecimalString,
  milesimosToInputBR,
  parseQuantidadeBR,
  subtotalPrevisto,
} from "./quantidade";

const n = (v: number | string) => BigInt(v);

describe("quantidade com 3 casas", () => {
  it("lê o texto da API sem ponto flutuante", () => {
    expect(decimalToMilesimos("240.000")).toBe(n(240000));
    expect(decimalToMilesimos("1.5")).toBe(n(1500));
    expect(decimalToMilesimos("0.001")).toBe(n(1));
    expect(decimalToMilesimos("1.0000")).toBe(n(1000));
    expect(decimalToMilesimos("1.0001")).toBeNull();
    expect(decimalToMilesimos("abc")).toBeNull();
  });

  it("aceita entrada brasileira e recusa formatos inválidos", () => {
    expect(parseQuantidadeBR("240")).toBe(n(240000));
    expect(parseQuantidadeBR("1,5")).toBe(n(1500));
    expect(parseQuantidadeBR("1.234,567")).toBe(n(1234567));
    expect(parseQuantidadeBR("1,2345")).toBeNull();
    expect(parseQuantidadeBR("-1")).toBeNull();
    expect(parseQuantidadeBR("12.34")).toBeNull();
    expect(parseQuantidadeBR("")).toBeNull();
  });

  it("formata e serializa", () => {
    expect(milesimosToDecimalString(n(240000))).toBe("240.000");
    expect(formatQuantidadeBR(n(1234500))).toBe("1.234,5");
    expect(formatQuantidadeBR(n(240000))).toBe("240");
    expect(milesimosToInputBR(n(1500))).toBe("1,5");
    expect(milesimosToInputBR(n(100000))).toBe("100");
  });

  it("subtotal arredonda para 2 casas como ROUND(q × v, 2)", () => {
    expect(subtotalPrevisto(n(240000), n(400))).toBe(n(96000)); // 240 × 4,00 = 960,00
    expect(subtotalPrevisto(n(1500), n(333))).toBe(n(500)); // 1,5 × 3,33 = 4,995 → 5,00
    expect(subtotalPrevisto(n(1), n(1))).toBe(n(0)); // 0,001 × 0,01 → 0,00
  });
});
