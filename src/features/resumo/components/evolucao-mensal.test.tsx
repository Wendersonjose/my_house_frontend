import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { parseJsonPreservingNumbers } from "@/lib/api/json";
import { formatCompetencia } from "@/lib/dates";
import { FAMILIA_FICTICIA, RESUMO_JSON } from "@/test/fixtures/resumo";

import { parseResumoList } from "../parse";
import { EvolucaoMensal } from "./evolucao-mensal";

/** Teste SIMULADO com o resumo fictício (sem chamada à API). */
const resumos = parseResumoList(parseJsonPreservingNumbers(RESUMO_JSON), FAMILIA_FICTICIA)!;

describe("EvolucaoMensal", () => {
  it("mostra uma coluna acessível por competência, em ordem cronológica, com legenda", () => {
    render(<EvolucaoMensal resumos={resumos} />);
    const colunas = screen.getAllByRole("listitem").filter((li) => li.getAttribute("tabindex") === "0");
    expect(colunas).toHaveLength(resumos.length);
    const ordem = colunas.map((c) => c.getAttribute("aria-label")!.split(":")[0]);
    const esperado = [...resumos].sort((a, b) => a.competencia.localeCompare(b.competencia)).map((r) => formatCompetencia(r.competencia));
    expect(ordem).toEqual(esperado);
    expect(screen.getByRole("list", { name: "Legenda" })).toHaveTextContent("Receitas efetivadas");
    expect(screen.getByText(/Não é saldo bancário/)).toBeInTheDocument();
  });

  it("não inventa zero para valor não informado e some com menos de dois meses", () => {
    const [primeiro, segundo] = resumos;
    const { container, rerender } = render(<EvolucaoMensal resumos={[{ ...primeiro, despesasEfetivadas: null }, segundo]} />);
    expect(container.querySelector('[aria-label*="despesas efetivadas não informadas"]')).not.toBeNull();
    rerender(<EvolucaoMensal resumos={[primeiro]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
