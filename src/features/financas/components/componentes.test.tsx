import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CATEGORIAS_JSON, CONTAS_JSON, FAMILIA_FICTICIA, IMOVEIS_JSON, LANCAMENTOS_JSON, OUTRO_MEMBRO, USUARIO_ATUAL, json } from "@/test/fixtures/financas";

/** Testes de componente com ações SIMULADAS (nenhuma Server Action real é chamada). */

vi.mock("../actions", () => ({
  criarCategoriaAction: vi.fn(),
  renomearCategoriaAction: vi.fn(),
  desativarCategoriaAction: vi.fn(),
  criarContaAction: vi.fn(),
  salvarLancamentoAction: vi.fn(),
  pagarLancamentoAction: vi.fn(),
}));
vi.mock("@/features/auth/actions", () => ({ sair: vi.fn() }));

import { valoresIniciais } from "../lancamentos";
import { parseCategorias, parseContas, parseImoveisResumo, parseLancamentos } from "../parse";
import { CategoriaAcoes } from "./categorias/categoria-acoes";
import { CategoriaForm } from "./categorias/categoria-form";
import { CategoriasLista } from "./categorias/categorias-lista";
import { ContaForm } from "./contas/conta-form";
import { ContasLista } from "./contas/contas-lista";
import { LancamentoDetalhe } from "./lancamentos/lancamento-detalhe";
import { LancamentoForm } from "./lancamentos/lancamento-form";
import { LancamentosLista } from "./lancamentos/lancamentos-lista";

const categorias = parseCategorias(json(CATEGORIAS_JSON))!;
const contas = parseContas(json(CONTAS_JSON))!;
const imoveis = parseImoveisResumo(json(IMOVEIS_JSON))!;
const lancamentos = parseLancamentos(json(LANCAMENTOS_JSON), FAMILIA_FICTICIA)!;
const sucesso = (message: string) => ({ ok: true as const, message, data: undefined });
const text = (el: HTMLElement) => (el.textContent ?? "").replace(/ /g, " ");

describe("CategoriaForm", () => {
  it("valida antes de enviar", async () => {
    const user = userEvent.setup();
    const action = vi.fn();
    render(<CategoriaForm action={action} />);
    await user.click(screen.getByRole("button", { name: "Criar categoria" }));
    expect(await screen.findByText("Informe o nome.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Nome/)).toHaveAttribute("aria-invalid", "true");
    expect(action).not.toHaveBeenCalled();
  });

  it("envia nome e tipo, mostra sucesso e limpa o campo", async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => sucesso('Categoria "Feira" criada.'));
    render(<CategoriaForm action={action} />);
    await user.type(screen.getByLabelText(/Nome/), "Feira");
    await user.click(screen.getByRole("radio", { name: "Receita" }));
    await user.click(screen.getByRole("button", { name: "Criar categoria" }));
    expect(action).toHaveBeenCalledWith({ nome: "Feira", tipo: "RECEITA" });
    expect(await screen.findByRole("status")).toHaveTextContent('Categoria "Feira" criada.');
    expect(screen.getByLabelText(/Nome/)).toHaveValue("");
  });

  it("mostra erro da API no campo", async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => ({ ok: false as const, kind: "conflict" as const, message: "Já existe.", fieldErrors: { nome: "Nome repetido." } }));
    render(<CategoriaForm action={action} />);
    await user.type(screen.getByLabelText(/Nome/), "Mercado");
    await user.click(screen.getByRole("button", { name: "Criar categoria" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Já existe.");
    expect(screen.getByText("Nome repetido.")).toBeInTheDocument();
  });
});

describe("formulários antes da hidratação", () => {
  it("nunca enviam por GET (dados na URL): usam POST e ficam desabilitados até hidratar", async () => {
    const { renderToString } = await import("react-dom/server");
    const html = [
      renderToString(<CategoriaForm action={vi.fn()} />),
      renderToString(<ContaForm action={vi.fn()} />),
      renderToString(
        <LancamentoForm id={null} inicial={valoresIniciais(null, "2026-11")} statusOriginal={null} contas={contas} categorias={categorias} imoveis={imoveis} salvar={vi.fn()} />,
      ),
    ];
    for (const h of html) {
      expect(h).toMatch(/<form[^>]*method="post"/);
      expect(h).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
    }
  });

  it("formulário de edição já chega preenchido no HTML do servidor", async () => {
    const { renderToString } = await import("react-dom/server");
    const luz = lancamentos[0];
    const h = renderToString(
      <LancamentoForm id={luz.id} inicial={valoresIniciais(luz, "2026-11")} statusOriginal={luz.status} contas={contas} categorias={categorias} imoveis={imoveis} salvar={vi.fn()} />,
    );
    expect(h).toContain('value="Conta de luz"');
    expect(h).toContain('value="189,90"');
    expect(h).toContain('value="2026-11"');
    expect(h).toContain('value="2026-11-05"');
    expect(h).toMatch(/<option value="7" selected="">Apartamento fictício<\/option>/);
  });
});

describe("CategoriaAcoes", () => {
  const mercado = categorias.find((c) => c.nome === "Mercado")!;

  it("desativação exige confirmação e não é apresentada como exclusão", async () => {
    const user = userEvent.setup();
    const desativar = vi.fn(async () => sucesso("ok"));
    render(<CategoriaAcoes categoria={mercado} desativar={desativar} renomear={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Desativar Mercado" }));
    const dialogo = screen.getByRole("alertdialog");
    expect(dialogo).toHaveTextContent("não são apagados");
    expect(within(dialogo).queryByText(/excluir/i)).toBeNull();
    await user.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    expect(desativar).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Desativar Mercado" }));
    await user.click(screen.getByRole("button", { name: "Desativar categoria" }));
    expect(desativar).toHaveBeenCalledWith(mercado.id);
  });

  it("renomeia pelo diálogo e informa o resultado", async () => {
    const user = userEvent.setup();
    const renomear = vi.fn(async () => sucesso('Categoria renomeada para "Supermercado".'));
    render(<CategoriaAcoes categoria={mercado} renomear={renomear} desativar={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Renomear Mercado" }));
    const campo = screen.getByLabelText(/Novo nome/);
    expect(campo).toHaveValue("Mercado");
    await user.clear(campo);
    await user.type(campo, "Supermercado");
    await user.click(screen.getByRole("button", { name: "Salvar nome" }));
    expect(renomear).toHaveBeenCalledWith(mercado.id, { nome: "Supermercado" });
    expect(await screen.findByRole("status")).toHaveTextContent("Supermercado");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("403 mostra falta de acesso sem oferecer novo login", async () => {
    const user = userEvent.setup();
    const desativar = vi.fn(async () => ({ ok: false as const, kind: "forbidden" as const, message: "Sua conta não tem acesso a esta família.", fieldErrors: {} }));
    render(<CategoriaAcoes categoria={mercado} desativar={desativar} renomear={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Desativar Mercado" }));
    await user.click(screen.getByRole("button", { name: "Desativar categoria" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("não tem acesso");
    expect(screen.queryByRole("button", { name: "Entrar novamente" })).toBeNull();
  });

  it("401 oferece novo login", async () => {
    const user = userEvent.setup();
    const desativar = vi.fn(async () => ({ ok: false as const, kind: "unauthorized" as const, message: "Sua sessão expirou.", fieldErrors: {} }));
    render(<CategoriaAcoes categoria={mercado} desativar={desativar} renomear={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Desativar Mercado" }));
    await user.click(screen.getByRole("button", { name: "Desativar categoria" }));
    expect(await screen.findByRole("button", { name: "Entrar novamente" })).toBeInTheDocument();
  });
});

describe("CategoriasLista", () => {
  it("agrupa por tipo e mostra estado vazio", () => {
    const { unmount } = render(<CategoriasLista categorias={categorias} />);
    expect(screen.getByRole("heading", { name: /Categorias de receita/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Categorias de despesa/ })).toBeInTheDocument();
    unmount();
    render(<CategoriasLista categorias={[]} />);
    expect(screen.getByRole("status")).toHaveTextContent("Nenhuma categoria ativa");
  });
});

describe("Contas", () => {
  it("lista saldo inicial em BRL sem chamá-lo de saldo atual", () => {
    render(<ContasLista contas={contas} />);
    const linha = screen.getByRole("rowheader", { name: "Conta conjunta" }).closest("tr")!;
    expect(text(linha)).toContain("-R$ 150,75");
    expect(text(linha)).toContain("01/10/2026");
    expect(screen.getByText(/não o saldo atual/)).toBeInTheDocument();
  });

  it("não exibe zero quando o saldo não vem na resposta", () => {
    render(<ContasLista contas={[{ ...contas[0], saldoInicial: null }]} />);
    expect(screen.getAllByText("Não informado").length).toBeGreaterThan(0);
    expect(screen.queryByText("R$ 0,00")).toBeNull();
  });

  it("valida o saldo no formato brasileiro e envia os valores digitados", async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => sucesso('Conta "Reserva" criada.'));
    render(<ContaForm action={action} />);
    await user.type(screen.getByLabelText(/^Nome/), "Reserva");
    await user.selectOptions(screen.getByLabelText(/^Tipo/), "INVESTIMENTO");
    await user.type(screen.getByLabelText(/Saldo inicial/), "12.34");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));
    expect(await screen.findByText("Informe um valor como 1.234,56.")).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/Saldo inicial/));
    await user.type(screen.getByLabelText(/Saldo inicial/), "1.234,56");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));
    expect(action).toHaveBeenCalledWith({ nome: "Reserva", tipo: "INVESTIMENTO", saldoInicial: "1.234,56", dataSaldoInicial: "" });
    expect(await screen.findByRole("status")).toHaveTextContent("criada");
  });
});

describe("LancamentoForm", () => {
  const props = {
    id: null,
    inicial: valoresIniciais(null, "2026-11"),
    statusOriginal: null,
    contas,
    categorias,
    imoveis,
  };

  it("mostra só categorias do tipo escolhido e limpa a categoria ao trocar o tipo", async () => {
    const user = userEvent.setup();
    render(<LancamentoForm {...props} salvar={vi.fn()} />);
    const categoria = screen.getByLabelText(/^Categoria/) as HTMLSelectElement;
    expect([...categoria.options].map((o) => o.text)).toEqual(["Escolha a categoria", "Energia elétrica", "Mercado"]);
    await user.selectOptions(categoria, "Mercado");
    await user.click(screen.getByRole("radio", { name: "Receita" }));
    expect([...categoria.options].map((o) => o.text)).toEqual(["Escolha a categoria", "Salário"]);
    expect(categoria).toHaveValue("");
  });

  it("pede data de pagamento só quando a situação é Efetivado", async () => {
    const user = userEvent.setup();
    render(<LancamentoForm {...props} salvar={vi.fn()} />);
    expect(screen.queryByLabelText(/Data do pagamento/)).toBeNull();
    await user.selectOptions(screen.getByLabelText(/^Situação/), "EFETIVADO");
    expect(screen.getByLabelText(/Data do pagamento/)).toBeInTheDocument();
    expect(screen.getByText(/não é confirmação bancária/)).toBeInTheDocument();
  });

  it("lançamento cancelado não oferece outra situação", () => {
    const cancelado = lancamentos.find((l) => l.status === "CANCELADO")!;
    render(<LancamentoForm {...props} id={cancelado.id} inicial={valoresIniciais(cancelado, "2026-11")} statusOriginal="CANCELADO" salvar={vi.fn()} />);
    const status = screen.getByLabelText(/^Situação/) as HTMLSelectElement;
    expect([...status.options].map((o) => o.value)).toEqual(["CANCELADO"]);
  });

  it("valida campos obrigatórios e envia os valores digitados", async () => {
    const user = userEvent.setup();
    const salvar = vi.fn(async () => sucesso("ok"));
    render(<LancamentoForm {...props} salvar={salvar} />);
    await user.click(screen.getByRole("button", { name: "Criar lançamento" }));
    expect(await screen.findByText("Informe a descrição.")).toBeInTheDocument();
    expect(screen.getByText("Escolha uma conta.")).toBeInTheDocument();
    expect(salvar).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/^Descrição/), "Internet");
    await user.type(screen.getByLabelText(/^Valor/), "99,90");
    await user.selectOptions(screen.getByLabelText(/^Conta/), "Carteira · Carteira");
    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Mercado");
    await user.type(screen.getByLabelText(/^Vencimento/), "2026-11-10");
    await user.selectOptions(screen.getByLabelText(/Imóvel/), "Apartamento fictício");
    await user.click(screen.getByRole("button", { name: "Criar lançamento" }));
    expect(salvar).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ descricao: "Internet", valor: "99,90", competencia: "2026-11", vencimento: "2026-11-10", imovelId: "7", status: "PREVISTO" }),
    );
  });

  it("desabilita o imóvel quando a consulta autorizada falhou", () => {
    render(<LancamentoForm {...props} imoveis={null} salvar={vi.fn()} />);
    expect(screen.getByLabelText(/Imóvel/)).toBeDisabled();
    expect(screen.getByText(/Não foi possível consultar os imóveis autorizados/)).toBeInTheDocument();
  });
});

describe("LancamentosLista e detalhe", () => {
  const nomes = {
    contas: new Map(contas.map((c) => [c.id, c.nome])),
    categorias: new Map(categorias.map((c) => [c.id, c.nome])),
    imoveis: new Map(imoveis.map((i) => [i.id, i.descricao])),
  };

  it("mostra vencidos, valores e o limite do servidor", () => {
    render(<LancamentosLista lancamentos={lancamentos} totalRecebido={500} limite={500} nomes={nomes} hoje="2026-11-06" filtrosLocaisAtivos={false} />);
    const luz = screen.getByRole("link", { name: /^Conta de luz/ });
    expect(text(luz)).toContain("Vencido");
    expect(text(luz)).toContain("R$ 189,90");
    expect(text(luz)).toContain("Apartamento fictício");
    expect(screen.getByText(/no máximo 500 lançamentos/)).toBeInTheDocument();
    expect(luz).toHaveAttribute("href", `/financas/lancamentos/${lancamentos[0].id}`);
    // Ações só para previstos: editar e registrar pagamento.
    expect(screen.getAllByRole("link", { name: /^Editar / })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /^Registrar pagamento de / })).toHaveLength(1);
    expect(screen.getByText(/Efetivados e cancelados não podem ser alterados/)).toBeInTheDocument();
  });

  it("indica filtro local e estado vazio", () => {
    render(<LancamentosLista lancamentos={[]} totalRecebido={3} limite={500} nomes={nomes} hoje="2026-11-06" filtrosLocaisAtivos />);
    expect(screen.getByText("0 de 3 recebidos da API (filtro local aplicado)")).toBeInTheDocument();
    expect(screen.getByText(/Nenhum lançamento carregado corresponde/)).toBeInTheDocument();
  });

  it("detalhe separa datas e identifica autoria sem nomes inventados", () => {
    const salario = lancamentos.find((l) => l.autorUsuarioId === OUTRO_MEMBRO)!;
    render(<LancamentoDetalhe lancamento={salario} usuarioAtualId={USUARIO_ATUAL} contaNome="Conta conjunta" categoriaNome="Salário" imovelNome={null} hoje="2026-11-06" />);
    expect(screen.getAllByText("Outro membro da família")).toHaveLength(2);
    expect(screen.getByText("Recebido em").nextSibling).toHaveTextContent("05/11/2026");
    expect(screen.getByText("Competência").nextSibling).toHaveTextContent("novembro de 2026");
    expect(screen.getByText("Atualizado em").nextSibling).toHaveTextContent("01/11/2026 22:30");
  });
});
