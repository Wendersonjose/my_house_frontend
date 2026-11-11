import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CATEGORIAS_JSON, CONTAS_JSON, FAMILIA_FICTICIA, IMOVEIS_JSON, LANC_CANCELADO, LANC_PREVISTO, USUARIO_ATUAL, json, lancamentoJson } from "@/test/fixtures/financas";

/**
 * Regressões encontradas na revisão da Entrega C (testes SIMULADOS):
 * envio duplicado por clique rápido e reativação de lançamento cancelado
 * em duas etapas (CANCELADO → PREVISTO → EFETIVADO).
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
vi.mock("@/features/auth/actions", () => ({ sair: vi.fn() }));

import { salvarLancamentoAction } from "./actions";
import { CategoriaForm } from "./components/categorias/categoria-form";
import { ContaForm } from "./components/contas/conta-form";
import { LancamentoForm } from "./components/lancamentos/lancamento-form";
import { statusPermitidos, valoresIniciais } from "./lancamentos";
import { parseCategorias, parseContas, parseImoveisResumo } from "./parse";

const categorias = parseCategorias(json(CATEGORIAS_JSON))!;
const contas = parseContas(json(CONTAS_JSON))!;
const imoveis = parseImoveisResumo(json(IMOVEIS_JSON))!;
const nunca = () => new Promise<never>(() => {});

beforeEach(() => {
  vi.stubEnv("SPRING_API_BASE_URL", "http://localhost:8080");
  mocks.access.mockResolvedValue({ ok: true, user: { id: USUARIO_ATUAL, email: null }, accessToken: "t", familiaId: FAMILIA_FICTICIA });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("envio duplicado", () => {
  it("categoria: duplo clique envia uma única vez", async () => {
    const user = userEvent.setup();
    const action = vi.fn(nunca);
    render(<CategoriaForm action={action} />);
    await user.type(screen.getByLabelText(/Nome/), "Feira");
    await user.dblClick(screen.getByRole("button", { name: "Criar categoria" }));
    await user.click(screen.getByRole("button", { name: "Criar categoria" }));
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("conta: duplo clique envia uma única vez", async () => {
    const user = userEvent.setup();
    const action = vi.fn(nunca);
    render(<ContaForm action={action} />);
    await user.type(screen.getByLabelText(/^Nome/), "Reserva");
    await user.dblClick(screen.getByRole("button", { name: "Criar conta" }));
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("lançamento: duplo clique envia uma única vez", async () => {
    const user = userEvent.setup();
    const salvar = vi.fn(nunca);
    const inicial = {
      ...valoresIniciais(null, "2026-11"),
      descricao: "Internet",
      valor: "99,90",
      contaId: contas[0].id,
      categoriaId: categorias.find((c) => c.tipo === "DESPESA")!.id,
      vencimento: "2026-11-10",
    };
    render(<LancamentoForm id={null} inicial={inicial} statusOriginal={null} contas={contas} categorias={categorias} imoveis={imoveis} salvar={salvar} />);
    await user.dblClick(screen.getByRole("button", { name: "Criar lançamento" }));
    expect(salvar).toHaveBeenCalledTimes(1);
  });
});

describe("lançamento cancelado", () => {
  const VALORES = {
    tipo: "DESPESA",
    descricao: "Compra cancelada",
    valor: "0,10",
    contaId: "d0000000-0000-4000-8000-000000000001",
    categoriaId: "c0000000-0000-4000-8000-000000000002",
    competencia: "2026-11",
    vencimento: "2026-11-20",
    efetivadoEm: "",
    imovelId: "",
    observacao: "",
  };

  const responder = (...bodies: string[]) => {
    const queue = [...bodies];
    const fetchMock = vi.fn(async () => new Response(queue.shift() ?? "", { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  it("a interface não oferece reativação (evita CANCELADO → PREVISTO → EFETIVADO)", () => {
    expect(statusPermitidos("CANCELADO")).toEqual(["CANCELADO"]);
  });

  it("a Server Action recusa qualquer mudança de situação a partir de CANCELADO, sem PUT", async () => {
    const fetchMock = responder(lancamentoJson(LANC_CANCELADO));
    const r = await salvarLancamentoAction(LANC_CANCELADO, { ...VALORES, status: "PREVISTO" });
    expect(r).toMatchObject({ ok: false, kind: "conflict" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("permite editar outros campos de um cancelado mantendo CANCELADO", async () => {
    const fetchMock = responder(lancamentoJson(LANC_CANCELADO), lancamentoJson(LANC_CANCELADO));
    await expect(salvarLancamentoAction(LANC_CANCELADO, { ...VALORES, status: "CANCELADO", descricao: "Compra cancelada (estorno)" })).rejects.toMatchObject({
      url: expect.stringContaining("aviso=editado"),
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("PREVISTO continua podendo ser efetivado pela edição", async () => {
    const fetchMock = responder(lancamentoJson(LANC_PREVISTO), lancamentoJson(LANC_PREVISTO));
    await expect(salvarLancamentoAction(LANC_PREVISTO, { ...VALORES, status: "EFETIVADO", efetivadoEm: "2026-11-05" })).rejects.toMatchObject({
      url: expect.stringContaining("aviso=editado"),
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
