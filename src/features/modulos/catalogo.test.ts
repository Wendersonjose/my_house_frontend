import { describe, expect, it } from "vitest";

import { NAV_ITEMS } from "@/components/layout/nav-items";

import { MODULOS, getModulo, statusDoModulo, type Modulo } from "./catalogo";

describe("catálogo de módulos", () => {
  it("tem os seis módulos planejados, com rotas únicas", () => {
    expect(MODULOS.map((m) => m.id)).toEqual(["painel", "imoveis", "financas", "pagamentos", "documentos", "configuracoes"]);
    expect(new Set(MODULOS.map((m) => m.href)).size).toBe(MODULOS.length);
  });

  it("todo recurso bloqueado explica a dependência e todo recurso em desenvolvimento indica a entrega", () => {
    for (const modulo of MODULOS) {
      for (const recurso of modulo.recursos) {
        if (recurso.status === "bloqueado") expect(recurso.motivo, recurso.nome).toBeTruthy();
        if (recurso.status === "proxima-entrega") expect(recurso.entrega, recurso.nome).toBeTruthy();
      }
    }
  });

  it("não marca como disponíveis as consultas globais de imóveis", () => {
    const listagem = getModulo("imoveis").recursos.find((r) => r.endpoint?.startsWith("GET /imoveis"));
    expect(listagem?.status).toBe("bloqueado");
    expect(statusDoModulo(getModulo("imoveis"))).not.toBe("disponivel");
  });

  it("mantém o envio de documentos bloqueado (limite de payload e ausência de CORS)", () => {
    const envio = getModulo("documentos").recursos.find((r) => r.nome.startsWith("Envio"));
    expect(envio?.status).toBe("bloqueado");
  });

  it("só considera disponível o que já tem interface entregue", () => {
    const disponiveis = MODULOS.flatMap((m) => m.recursos.filter((r) => r.status === "disponivel").map((r) => `${m.id}: ${r.nome}`));
    expect(disponiveis).toEqual([
      "painel: Resumo por competência (previsto × efetivado)",
      "configuracoes: Tema claro, escuro ou do sistema",
      "configuracoes: Sessão e saída da conta",
    ]);
  });

  it("agrega a situação do módulo", () => {
    const base: Modulo = { ...getModulo("painel"), recursos: [] };
    expect(statusDoModulo({ ...base, recursos: [{ nome: "a", status: "bloqueado", motivo: "x" }] })).toBe("bloqueado");
    expect(
      statusDoModulo({ ...base, recursos: [{ nome: "a", status: "bloqueado", motivo: "x" }, { nome: "b", status: "proxima-entrega", entrega: "C" }] }),
    ).toBe("proxima-entrega");
  });

  it("deriva a navegação do catálogo", () => {
    expect(NAV_ITEMS.map((i) => i.href)).toEqual(MODULOS.map((m) => m.href));
  });
});
