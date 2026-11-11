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

  it("imóveis seguem o contrato atual (cadastro por família, sem o antigo POST /imoveis)", () => {
    const imoveis = getModulo("imoveis");
    expect(imoveis.recursos.some((r) => r.status === "disponivel")).toBe(false);
    expect(imoveis.recursos.map((r) => r.endpoint)).toContain("POST /familias/{familiaId}/imoveis");
    expect(imoveis.recursos.some((r) => r.endpoint === "POST /imoveis" || r.endpoint?.includes("POST /imoveis ·"))).toBe(false);
  });

  it("mantém o envio de documentos bloqueado (limite de payload e ausência de CORS)", () => {
    const envio = getModulo("documentos").recursos.find((r) => r.nome.startsWith("Envio"));
    expect(envio?.status).toBe("bloqueado");
  });

  it("só considera disponível o que já tem interface entregue", () => {
    const disponiveis = MODULOS.flatMap((m) => m.recursos.filter((r) => r.status === "disponivel").map((r) => `${m.id}: ${r.nome}`));
    expect(disponiveis).toEqual([
      "painel: Resumo por competência (previsto × efetivado)",
      "financas: Categorias: listar, criar, renomear e desativar",
      "financas: Contas: listar e criar",
      "financas: Lançamentos: listar por competência/imóvel, criar, detalhar e editar",
      "pagamentos: Registrar pagamento de lançamento (data de pagamento)",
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
