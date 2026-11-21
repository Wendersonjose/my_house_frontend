import { describe, expect, it } from "vitest";

import { NAV_ITEMS } from "@/components/layout/nav-items";

import { MODULOS, getModulo, statusDoModulo, type Modulo } from "./catalogo";

describe("catálogo de módulos", () => {
  it("tem os sete módulos planejados, com rotas únicas", () => {
    expect(MODULOS.map((m) => m.id)).toEqual(["painel", "imoveis", "manutencoes", "financas", "pagamentos", "documentos", "configuracoes"]);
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
    expect(imoveis.recursos.some((r) => r.status === "disponivel")).toBe(true);
    expect(imoveis.recursos.map((r) => r.endpoint)).toContain("POST /familias/{familiaId}/imoveis");
    expect(imoveis.recursos.some((r) => r.endpoint === "POST /imoveis" || r.endpoint?.includes("POST /imoveis ·"))).toBe(false);
  });

  it("envio de documentos: até 4 MB disponível, acima disso bloqueado pelo limite da plataforma", () => {
    const envios = getModulo("documentos").recursos.filter((r) => r.nome.startsWith("Envio"));
    expect(envios.map((r) => r.status)).toEqual(["disponivel", "bloqueado"]);
  });

  it("só considera disponível o que já tem interface entregue", () => {
    const disponiveis = MODULOS.flatMap((m) => m.recursos.filter((r) => r.status === "disponivel").map((r) => `${m.id}: ${r.nome}`));
    expect(disponiveis).toEqual([
      "painel: Resumo por competência (previsto × efetivado)",
      "painel: Evolução mensal (gráfico) e histórico por competência",
      "painel: Próximos vencimentos",
      "imoveis: Listar e detalhar imóveis autorizados",
      "imoveis: Cadastrar imóvel na família (ADMIN)",
      "imoveis: Atualização parcial (só campos alterados)",
      "manutencoes: Cadastrar, listar, detalhar e editar manutenções",
      "manutencoes: Mudar situação (cotação, espera, execução, conclusão, cancelamento)",
      "financas: Categorias: listar, criar, renomear e desativar",
      "financas: Contas: listar e criar",
      "financas: Lançamentos: listar por competência/imóvel, criar, detalhar e editar",
      "pagamentos: Registrar pagamento de lançamento (data de pagamento)",
      "pagamentos: Agenda de vencimentos e histórico de efetivados",
      "pagamentos: Comprovantes vinculados ao lançamento",
      "documentos: Listar, detalhar, editar metadados e excluir (lógico)",
      "documentos: Download autenticado",
      "documentos: Envio de arquivos PDF, JPG ou PNG até 4 MB",
      "configuracoes: Tema claro, escuro ou do sistema",
      "configuracoes: Sessão e saída da conta",
      "configuracoes: Família atual, papel e troca de família",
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
