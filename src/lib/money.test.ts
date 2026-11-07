import { describe, expect, it } from "vitest";

import { centsToDecimalString, decimalToCents, formatBRL, parseBRLInput, subtractCents } from "./money";

const nbsp = (s: string) => s.replace(/ /g, " ");

describe("decimalToCents", () => {
  it("converte texto decimal em centavos inteiros", () => {
    expect(decimalToCents("1234.56")).toBe(BigInt(123456));
    expect(decimalToCents("0.1")).toBe(BigInt(10));
    expect(decimalToCents("5000")).toBe(BigInt(500000));
    expect(decimalToCents("-12.30")).toBe(BigInt(-1230));
    expect(decimalToCents("12.300")).toBe(BigInt(1230));
  });

  it("preserva valores acima do limite seguro de Number", () => {
    expect(decimalToCents("123456789012345678.99")).toBe(BigInt("12345678901234567899"));
  });

  it("rejeita formatos inválidos e frações abaixo de centavo", () => {
    expect(decimalToCents("1e3")).toBeNull();
    expect(decimalToCents("abc")).toBeNull();
    expect(decimalToCents("1.005")).toBeNull();
    expect(decimalToCents("")).toBeNull();
  });
});

describe("cálculos sem ponto flutuante", () => {
  it("0.10 + 0.20 resulta exatamente em 0.30", () => {
    const soma = decimalToCents("0.10")! + decimalToCents("0.20")!;
    expect(centsToDecimalString(soma)).toBe("0.30");
  });

  it("subtrai e formata diferença negativa", () => {
    const diff = subtractCents(decimalToCents("0.10")!, decimalToCents("0.20")!);
    expect(centsToDecimalString(diff)).toBe("-0.10");
    expect(nbsp(formatBRL(diff))).toBe("-R$ 0,10");
  });
});

describe("formatBRL", () => {
  it("formata em reais com separadores pt-BR", () => {
    expect(nbsp(formatBRL(BigInt(123456789)))).toBe("R$ 1.234.567,89");
    expect(nbsp(formatBRL(BigInt(0)))).toBe("R$ 0,00");
  });

  it("formata valores grandes sem perder centavos", () => {
    expect(nbsp(formatBRL(BigInt("12345678901234567899")))).toBe("R$ 123.456.789.012.345.678,99");
  });
});

describe("parseBRLInput", () => {
  it("lê valores digitados em formato brasileiro", () => {
    expect(parseBRLInput("1.234,56")).toBe(BigInt(123456));
    expect(parseBRLInput("1234,5")).toBe(BigInt(123450));
    expect(parseBRLInput("R$ 10")).toBe(BigInt(1000));
    expect(parseBRLInput("R$ 0,01")).toBe(BigInt(1));
    expect(parseBRLInput("1.000.000,00")).toBe(BigInt(100000000));
  });

  it("rejeita entradas ambíguas ou inválidas", () => {
    for (const v of ["", "-10", "1,234", "12.34", "1.23,00", "abc", "10,"]) {
      expect(parseBRLInput(v), v).toBeNull();
    }
  });
});
