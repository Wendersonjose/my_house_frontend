import { describe, expect, it } from "vitest";

import { escolherFamilia, type FamiliaVinculada } from "./selecao";

const A = "aaaaaaaa-0000-4000-8000-00000000000a";
const B = "bbbbbbbb-0000-4000-8000-00000000000b";
const f = (familiaId: string, ativa = true): FamiliaVinculada => ({ familiaId, nome: "Família fictícia", papel: "MEMBRO", ativa });

describe("escolherFamilia (preparação para GET /familias/minhas)", () => {
  it("uma família ativa é selecionada automaticamente", () => {
    expect(escolherFamilia([f(A), f(B, false)], null)).toEqual({ status: "selecionada", familiaId: A, automatica: true });
  });

  it("várias famílias pedem escolha explícita", () => {
    expect(escolherFamilia([f(A), f(B)], null)).toMatchObject({ status: "escolher", opcoes: [{ familiaId: A }, { familiaId: B }] });
  });

  it("nenhuma família ativa vira estado vazio", () => {
    expect(escolherFamilia([], null)).toEqual({ status: "nenhuma" });
    expect(escolherFamilia([f(A, false)], A)).toEqual({ status: "nenhuma" });
  });

  it("preferência fora dos vínculos ativos é negada, nunca usada", () => {
    expect(escolherFamilia([f(A), f(B, false)], B)).toEqual({ status: "negada" });
    expect(escolherFamilia([f(A)], "cccccccc-0000-4000-8000-00000000000c")).toEqual({ status: "negada" });
    expect(escolherFamilia([f(A), f(B)], B.toUpperCase())).toEqual({ status: "selecionada", familiaId: B, automatica: false });
  });
});
