import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseJsonPreservingNumbers } from "@/lib/api/json";
import { FAMILIA_FICTICIA, USUARIO_ATUAL } from "@/test/fixtures/financas";

/**
 * Testes SIMULADOS do módulo de manutenções: `fetch`, acesso e navegação
 * são dublês; dados fictícios. Nenhuma requisição sai para o Spring real.
 */

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  refresh: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
}));
vi.mock("@/features/familia/access", () => ({ resolveFamilyAccess: mocks.access }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { alterarStatusManutencaoAction, salvarManutencaoAction } from "./actions";
import { AcoesStatus } from "./components/acoes-status";
import { ManutencaoForm } from "./components/manutencao-form";
import { ManutencoesKanban } from "./components/manutencoes-lista";
import { parseManutencoes } from "./parse";
import { acoesPermitidas, aplicarFiltros, calcularIndicadores, estaAtrasada, lerFiltros, ordenar, transicaoPermitida } from "./regras";
import { atualizacaoPayload, cadastroPayload, manutencaoSchema, valoresIniciais } from "./schemas";
import { STATUS_MANUTENCAO, type StatusManutencao } from "./types";

const ID = (n: number) => `90000000-0000-4000-8000-00000000000${n}`;
const item = (n: number, o: Record<string, unknown> = {}) =>
  JSON.stringify({
    id: ID(n),
    familiaId: FAMILIA_FICTICIA,
    imovelId: 7,
    autorUsuarioId: USUARIO_ATUAL,
    titulo: `Manutenção fictícia ${n}`,
    descricao: null,
    ambiente: "Cozinha",
    tipo: "CORRETIVA",
    prioridade: "MEDIA",
    status: "PLANEJADA",
    valorEstimado: null,
    dataPrevista: null,
    dataInicio: null,
    dataConclusao: null,
    observacao: null,
    criadoEm: "2026-11-10T12:00:00Z",
    atualizadoEm: "2026-11-10T12:00:00Z",
    ...o,
  }).replace('"valorEstimado":"__1250.10__"', '"valorEstimado":1250.10');

const LISTA = `[${[
  item(1, { status: "EM_EXECUCAO", prioridade: "URGENTE", dataPrevista: "2026-11-01", dataInicio: "2026-10-30", valorEstimado: "__1250.10__" }),
  item(2, { status: "PLANEJADA", prioridade: "BAIXA", dataPrevista: "2026-12-01", ambiente: "Banheiro" }),
  item(3, { status: "CONCLUIDA", prioridade: "URGENTE", dataPrevista: "2026-10-01", dataInicio: "2026-09-30", dataConclusao: "2026-10-01" }),
  item(4, { status: "CANCELADA", dataPrevista: "2026-09-01" }),
].join(",")}]`;
const lista = () => parseManutencoes(parseJsonPreservingNumbers(LISTA), FAMILIA_FICTICIA)!;
const HOJE = "2026-11-21";

type Call = { url: string; method: string; body: string | undefined };
let calls: Call[] = [];
function respond(...responses: Response[]) {
  const queue = [...responses];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL, init: RequestInit) => {
      calls.push({ url: url.toString(), method: String(init.method), body: typeof init.body === "string" ? init.body : undefined });
      const next = queue.shift();
      if (!next) throw new Error("fetch inesperado");
      return next;
    }),
  );
}
const ok = (b: string, status = 200) => new Response(b, { status, headers: { "Content-Type": "application/json" } });
const BASE = `http://localhost:8080/familias/${FAMILIA_FICTICIA}/manutencoes`;
const VALORES = { ...valoresIniciais(null, 7), titulo: "Trocar resistência", valorEstimado: "1.250,10", dataPrevista: "2026-12-05" };

beforeEach(() => {
  calls = [];
  vi.stubEnv("SPRING_API_BASE_URL", "http://localhost:8080");
  mocks.access.mockResolvedValue({ ok: true, user: { id: USUARIO_ATUAL, email: null }, accessToken: "token-ficticio", familiaId: FAMILIA_FICTICIA });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("contrato", () => {
  it("lê o DTO com valor exato e recusa registro de outra família", () => {
    const [m] = lista();
    expect(m).toMatchObject({ status: "EM_EXECUCAO", valorEstimado: BigInt(125010), dataInicio: "2026-10-30" });
    const outra = LISTA.replaceAll(FAMILIA_FICTICIA, "b0000000-0000-4000-8000-000000000999");
    expect(parseManutencoes(parseJsonPreservingNumbers(outra), FAMILIA_FICTICIA)).toBeNull();
    expect(parseManutencoes(parseJsonPreservingNumbers(`[${item(1, { status: "ARQUIVADA" })}]`), FAMILIA_FICTICIA)).toBeNull();
  });

  it("payloads não enviam status, datas do ciclo nem versão; PUT não envia imóvel", () => {
    const dados = manutencaoSchema.parse(VALORES);
    const post = JSON.stringify(cadastroPayload(dados));
    expect(post).toContain('"valorEstimado":1250.10');
    expect(Object.keys(JSON.parse(post)).sort()).toEqual(
      ["ambiente", "dataPrevista", "descricao", "imovelId", "observacao", "prioridade", "tipo", "titulo", "valorEstimado"].sort(),
    );
    const put = JSON.parse(JSON.stringify(atualizacaoPayload(dados)));
    expect(Object.keys(put).sort()).toEqual(["ambiente", "dataPrevista", "descricao", "observacao", "prioridade", "tipo", "titulo", "valorEstimado"].sort());
  });

  it("valida título, ambiente, valor (não negativo, 2 casas, NUMERIC(14,2)) e data", () => {
    const erro = (o: Partial<typeof VALORES>) => !manutencaoSchema.safeParse({ ...VALORES, ...o }).success;
    expect(erro({ titulo: "   " })).toBe(true);
    expect(erro({ titulo: "x".repeat(151) })).toBe(true);
    expect(erro({ ambiente: "x".repeat(101) })).toBe(true);
    expect(erro({ valorEstimado: "-10" })).toBe(true);
    expect(erro({ valorEstimado: "10,123" })).toBe(true);
    expect(erro({ valorEstimado: "1.000.000.000.000,00" })).toBe(true);
    expect(erro({ dataPrevista: "31/12/2026" })).toBe(true);
    expect(erro({ imovelId: "" })).toBe(true);
    expect(manutencaoSchema.parse({ ...VALORES, valorEstimado: "999.999.999.999,99", ambiente: "  " })).toMatchObject({ ambiente: null });
    expect(valoresIniciais(null).prioridade).toBe("MEDIA");
  });
});

describe("regras", () => {
  it("transições espelham o backend; encerradas não têm ações", () => {
    const esperado: Record<StatusManutencao, StatusManutencao[]> = {
      PLANEJADA: ["EM_COTACAO", "AGUARDANDO", "EM_EXECUCAO", "CANCELADA"],
      EM_COTACAO: ["AGUARDANDO", "EM_EXECUCAO", "CANCELADA"],
      AGUARDANDO: ["EM_COTACAO", "EM_EXECUCAO", "CANCELADA"],
      EM_EXECUCAO: ["AGUARDANDO", "CONCLUIDA", "CANCELADA"],
      CONCLUIDA: [],
      CANCELADA: [],
    };
    for (const de of STATUS_MANUTENCAO) {
      expect(STATUS_MANUTENCAO.filter((para) => transicaoPermitida(de, para))).toEqual(
        STATUS_MANUTENCAO.filter((s) => esperado[de].includes(s)),
      );
    }
    expect(acoesPermitidas("EM_EXECUCAO")).toEqual(["aguardar", "concluir", "cancelar"]);
    expect(acoesPermitidas("CONCLUIDA")).toEqual([]);
  });

  it("atraso e indicadores usam só abertas; estimado não inclui encerradas", () => {
    const l = lista();
    expect(l.map((m) => estaAtrasada(m, HOJE))).toEqual([true, false, false, false]);
    const ind = calcularIndicadores(l, HOJE);
    expect(ind).toMatchObject({ total: 4, urgentesAbertas: 1, atrasadas: 1, estimadoAbertas: BigInt(125010), abertasSemEstimativa: 1 });
    expect(ind.porStatus).toMatchObject({ EM_EXECUCAO: 1, PLANEJADA: 1, CONCLUIDA: 1, CANCELADA: 1, EM_COTACAO: 0 });
  });

  it("filtros e ordenação locais; valores da URL saneados", () => {
    const l = lista();
    const f = lerFiltros({ q: "fictícia 2", status: "XPTO", imovel: "../7", ordem: "drop table", visao: "kanban" });
    expect(f).toMatchObject({ status: null, imovelId: null, ordem: "recentes", visao: "kanban" });
    expect(aplicarFiltros(l, f, HOJE).map((m) => m.id)).toEqual([ID(2)]);
    expect(aplicarFiltros(l, lerFiltros({ atrasadas: "1" }), HOJE).map((m) => m.id)).toEqual([ID(1)]);
    expect(aplicarFiltros(l, lerFiltros({ ambiente: "banheiro" }), HOJE).map((m) => m.id)).toEqual([ID(2)]);
    expect(ordenar(l, "prioridade")[0].prioridade).toBe("URGENTE");
    expect(ordenar(l, "valor")[0].id).toBe(ID(1));
    expect(ordenar(l, "prevista").map((m) => m.dataPrevista)).toEqual(["2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"]);
  });
});

describe("Server Actions", () => {
  it("cadastra com POST na família do servidor e abre o detalhe", async () => {
    respond(ok(item(5), 201));
    await expect(salvarManutencaoAction(null, VALORES)).rejects.toMatchObject({ url: `/manutencoes/${ID(5)}?aviso=manutencao-criada` });
    expect(calls[0]).toMatchObject({ method: "POST", url: BASE });
  });

  it("400 da API (imóvel de outra família) vira mensagem clara, sem sucesso", async () => {
    respond(new Response(JSON.stringify({ mensagem: "Imóvel não vinculado a esta família." }), { status: 400 }));
    expect(await salvarManutencaoAction(null, VALORES)).toMatchObject({ ok: false, kind: "validation", message: "Imóvel não vinculado a esta família." });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("PUT com 409: consulta de novo, devolve a versão atual e não repete a alteração", async () => {
    respond(
      new Response(JSON.stringify({ mensagem: "O registro foi alterado por outra operação. Atualize os dados e tente novamente." }), { status: 409 }),
      ok(item(1, { status: "CONCLUIDA", dataInicio: "2026-11-01", dataConclusao: "2026-11-20" })),
    );
    const r = await salvarManutencaoAction(ID(1), VALORES);
    expect(r).toMatchObject({ ok: false, kind: "conflict", atual: { status: "Concluída", encerrada: true } });
    expect(calls.map((c) => c.method)).toEqual(["PUT", "GET"]);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("muda status com PATCH sem corpo e recarrega a tela", async () => {
    respond(ok(item(1, { status: "EM_COTACAO" })));
    expect(await alterarStatusManutencaoAction(ID(1), "cotacao")).toMatchObject({ ok: true, message: expect.stringContaining("Em cotação") });
    expect(calls[0]).toMatchObject({ method: "PATCH", url: `${BASE}/${ID(1)}/cotacao`, body: undefined });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("no detalhe, o sucesso volta ao detalhe com aviso novo", async () => {
    respond(ok(item(1, { status: "EM_COTACAO" })));
    await expect(alterarStatusManutencaoAction(ID(1), "cotacao", "detalhe")).rejects.toMatchObject({ url: `/manutencoes/${ID(1)}?aviso=situacao-alterada` });
    respond(ok(item(1, { status: "EM_COTACAO" })));
    await expect(alterarStatusManutencaoAction(ID(1), "cotacao", "https://externo.example")).resolves.toMatchObject({ ok: true });
  });

  it("409 na transição recarrega os dados e não repete", async () => {
    respond(new Response(null, { status: 409 }));
    expect(await alterarStatusManutencaoAction(ID(1), "concluir")).toMatchObject({ ok: false, kind: "conflict" });
    expect(calls).toHaveLength(1);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("ação ou identificador adulterados e falta de família não chegam à API; 401 pede novo login", async () => {
    respond(new Response(null, { status: 401 }));
    expect(await alterarStatusManutencaoAction(ID(1), "excluir")).toMatchObject({ ok: false, kind: "unavailable" });
    expect(await alterarStatusManutencaoAction("../imoveis", "cancelar")).toMatchObject({ ok: false, kind: "unavailable" });
    mocks.access.mockResolvedValueOnce({ ok: false, failure: { reason: "familia", contexto: { status: "nenhuma" } } });
    expect(await salvarManutencaoAction(null, VALORES)).toMatchObject({ ok: false, kind: "unavailable" });
    expect(calls).toHaveLength(0);
    expect(await alterarStatusManutencaoAction(ID(1), "cancelar")).toMatchObject({ ok: false, kind: "unauthorized" });
  });
});

describe("componentes", () => {
  it("mostra só as ações permitidas e pede confirmação para concluir", async () => {
    const user = userEvent.setup();
    const alterar = vi.fn().mockResolvedValue({ ok: true, message: "Situação alterada.", data: undefined });
    render(<AcoesStatus id={ID(1)} titulo="Vazamento" status="EM_EXECUCAO" alterar={alterar} />);
    const grupo = screen.getByRole("group", { name: "Mudar situação" });
    expect(within(grupo).getAllByRole("button").map((b) => b.textContent)).toEqual(["Colocar em espera", "Concluir manutenção", "Cancelar manutenção"]);
    await user.click(screen.getByRole("button", { name: "Concluir manutenção" }));
    expect(alterar).not.toHaveBeenCalled();
    const dialogo = screen.getByRole("alertdialog");
    expect(dialogo).toHaveTextContent(/não pode mais ser editada/);
    await user.click(within(dialogo).getByRole("button", { name: "Concluir manutenção" }));
    expect(alterar).toHaveBeenCalledWith(ID(1), "concluir", "detalhe");
  });

  it("estados finais não oferecem ações", () => {
    const { container } = render(<AcoesStatus id={ID(3)} titulo="x" status="CONCLUIDA" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("Kanban tem as seis colunas e marca atraso com texto", () => {
    render(<ManutencoesKanban lista={lista()} nomes={new Map([[7, "Casa fictícia"]])} hoje={HOJE} />);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(6);
    expect(screen.getByText("Atrasada")).toBeInTheDocument();
    expect(screen.getAllByText("Casa fictícia").length).toBeGreaterThan(0);
  });

  it("formulário valida no navegador e bloqueia cadastro sem imóveis da família", async () => {
    const user = userEvent.setup();
    const salvar = vi.fn();
    const { unmount } = render(<ManutencaoForm id={null} inicial={valoresIniciais(null)} imoveis={[{ id: 7, nome: "Casa fictícia" }]} salvar={salvar} />);
    await user.click(screen.getByRole("button", { name: "Cadastrar manutenção" }));
    expect(await screen.findByText("Escolha o imóvel.")).toBeInTheDocument();
    expect(screen.getByText("Informe o título.")).toBeInTheDocument();
    expect(salvar).not.toHaveBeenCalled();
    unmount();
    render(<ManutencaoForm id={null} inicial={valoresIniciais(null)} imoveis={null} motivoImoveis="Indisponível para várias famílias." salvar={salvar} />);
    expect(screen.getByRole("button", { name: "Cadastrar manutenção" })).toBeDisabled();
    expect(screen.getByText("Indisponível para várias famílias.")).toBeInTheDocument();
  });

  it("depois de um 409 mantém o que foi digitado e mostra a versão do servidor", async () => {
    const user = userEvent.setup();
    const salvar = vi.fn().mockResolvedValue({
      ok: false,
      kind: "conflict",
      message: "A manutenção foi alterada por outra operação.",
      fieldErrors: {},
      atual: { status: "Em execução", encerrada: false, titulo: "Título no servidor", prioridade: "Alta", valorEstimado: null, dataPrevista: null, atualizadoEm: null },
    });
    render(<ManutencaoForm id={ID(1)} inicial={valoresIniciais(lista()[0])} imoveis={null} imovelAtual="Casa fictícia" salvar={salvar} />);
    const titulo = screen.getByLabelText(/^Título/);
    await user.clear(titulo);
    await user.type(titulo, "Meu título digitado");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
    expect(await screen.findByText("Versão atual no servidor")).toBeInTheDocument();
    expect(screen.getByText("Título no servidor")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Título/)).toHaveValue("Meu título digitado");
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar mesmo assim" })).toBeEnabled());
    expect(salvar).toHaveBeenCalledTimes(1);
  });
});
