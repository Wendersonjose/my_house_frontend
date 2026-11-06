import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { parseJsonPreservingNumbers } from "@/lib/api/json";
import { FAMILIA_FICTICIA, RESUMO_JSON } from "@/test/fixtures/resumo";

import { parseResumoList } from "../parse";
import { buildCompetenciaOptions, selectCompetencia } from "../select";
import { CompetenciaNav } from "./competencia-nav";
import { ApiErrorState, ConfigState } from "./resumo-states";
import { ResumoHistorico, ResumoMesVazio, ResumoMetricas } from "./resumo-view";

const resumos = parseResumoList(parseJsonPreservingNumbers(RESUMO_JSON), FAMILIA_FICTICIA)!;
const text = (el: HTMLElement) => (el.textContent ?? "").replace(/ /g, " ");

describe("ResumoMetricas", () => {
  it("mostra as quatro métricas separadas da competência selecionada", () => {
    const resumo = selectCompetencia(resumos, "2026-11")!;
    render(<ResumoMetricas resumo={resumo} />);

    const card = (label: string) => screen.getByText(label).closest("[data-slot=card]") as HTMLElement;
    expect(text(card("Receitas efetivadas"))).toContain("R$ 0,00");
    expect(text(card("Despesas efetivadas"))).toContain("R$ 1.250,10");
    expect(text(card("Receitas previstas"))).toContain("R$ 8.400,00");
    expect(text(card("Despesas previstas"))).toContain("R$ 3.120,45");
    expect(screen.getByText(/Não representa saldo bancário/)).toBeInTheDocument();
  });

  it("calcula a diferença em centavos", () => {
    const resumo = selectCompetencia(resumos, "2026-08")!;
    render(<ResumoMetricas resumo={resumo} />);
    const linha = screen.getByText("Efetivado (receitas − despesas)").parentElement!;
    expect(text(linha)).toContain("-R$ 0,10");
  });

  it("não exibe zero quando a API não informa o valor", () => {
    const resumo = { ...selectCompetencia(resumos, "2026-10")!, receitasEfetivadas: null };
    render(<ResumoMetricas resumo={resumo} />);
    const card = screen.getByText("Receitas efetivadas").closest("[data-slot=card]") as HTMLElement;
    expect(text(card)).toContain("Não informado pela API");
    expect(text(card)).not.toContain("R$ 0,00");
    expect(screen.getAllByText("Não calculado").length).toBeGreaterThan(0);
  });
});

describe("mês sem movimentações", () => {
  it("mostra estado vazio sem valores zerados", () => {
    expect(selectCompetencia(resumos, "2026-09")).toBeNull();
    render(<ResumoMesVazio competencia="2026-09" temHistorico />);
    const status = screen.getByRole("status");
    expect(text(status)).toContain("Sem movimentações em setembro de 2026");
    expect(text(status)).not.toMatch(/R\$/);
  });
});

describe("ResumoHistorico", () => {
  it("lista competências em tabela com link para cada mês", () => {
    render(<ResumoHistorico resumos={resumos} selecionada="2026-10" />);
    const tabela = screen.getByRole("table");
    const linhas = within(tabela).getAllByRole("row");
    expect(linhas).toHaveLength(4); // cabeçalho + 3
    const atual = within(tabela).getByRole("link", { current: "page" });
    expect(atual).toHaveAttribute("href", "/painel?competencia=2026-10");
  });
});

describe("CompetenciaNav", () => {
  it("oferece navegação por teclado entre meses", () => {
    const opcoes = buildCompetenciaOptions(resumos, "2026-11", "2026-10");
    render(<CompetenciaNav selecionada="2026-10" atual="2026-11" opcoes={opcoes} />);
    expect(screen.getByRole("link", { name: /Competência anterior: setembro de 2026/ })).toHaveAttribute(
      "href",
      "/painel?competencia=2026-09",
    );
    expect(screen.getByRole("link", { name: /Mês atual/ })).toHaveAttribute("href", "/painel?competencia=2026-11");
    expect(screen.getByLabelText("Escolher competência")).toHaveValue("2026-10");
    expect(opcoes[0]).toBe("2026-12");
  });
});

describe("estados de erro e configuração", () => {
  const base = { status: null, message: null, fieldErrors: [] };

  it("diferencia sessão expirada (401) de falta de vínculo (403)", () => {
    const { unmount } = render(
      <ApiErrorState error={{ ...base, kind: "unauthorized", status: 401 }} retryHref="/painel" sessionAction={<button>Entrar novamente</button>} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Sua sessão expirou");
    expect(screen.getByRole("button", { name: "Entrar novamente" })).toBeInTheDocument();
    unmount();

    render(<ApiErrorState error={{ ...base, kind: "forbidden", status: 403 }} retryHref="/painel" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Sem acesso a esta família");
    expect(screen.queryByText("Sua sessão expirou")).toBeNull();
  });

  it("informa falha do backend sem simular sucesso", () => {
    render(<ApiErrorState error={{ ...base, kind: "server", status: 503 }} retryHref="/painel?competencia=2026-10" />);
    expect(screen.getByRole("alert")).toHaveTextContent("A API está indisponível");
    expect(screen.getByRole("link", { name: "Tentar novamente" })).toHaveAttribute("href", "/painel?competencia=2026-10");
    expect(screen.queryByText(/R\$/)).toBeNull();
  });

  it("informa falha de rede", () => {
    render(<ApiErrorState error={{ ...base, kind: "network" }} retryHref="/painel" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível conectar à API");
  });

  it("explica configuração de família ausente", () => {
    render(<ConfigState problem="family-missing" />);
    expect(screen.getByRole("status")).toHaveTextContent("Família não configurada");
  });
});
