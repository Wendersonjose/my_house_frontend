import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CAT_LUZ,
  CAT_SALARIO,
  CONTA_CORRENTE,
  FAMILIA_FICTICIA,
  LANCAMENTOS_JSON,
  LANC_CANCELADO,
  LANC_EFETIVADO,
  LANC_PREVISTO,
  USUARIO_ATUAL,
  json,
  lancamentoJson,
} from "@/test/fixtures/financas";

/**
 * Testes SIMULADOS do registro de pagamento, do bloqueio de edição e dos
 * filtros locais. `fetch` e o acesso à família são dublês; nenhuma
 * requisição sai para o Spring real.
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

import { pagarLancamentoAction, salvarLancamentoAction } from "./actions";
import { PagamentoDialog } from "./components/lancamentos/pagamento-dialog";
import { aplicarFiltrosLocais, filtrosParaQuery, lerFiltros, motivoBloqueio, podeEditar, podePagar, temFiltroLocal } from "./lancamentos";
import { parseLancamentos } from "./parse";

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

const ok = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "application/json" } });
const PASSADO = "2026-01-15";

const VALORES = {
  tipo: "DESPESA",
  descricao: "Conta de luz",
  valor: "189,90",
  contaId: CONTA_CORRENTE,
  categoriaId: CAT_LUZ,
  competencia: "2026-11",
  vencimento: "2026-11-05",
  status: "PREVISTO",
  efetivadoEm: "",
  imovelId: "",
  observacao: "",
};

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

describe("pagarLancamentoAction", () => {
  it("paga lançamento previsto com PATCH …/pagar e abre o detalhe", async () => {
    respond(ok(lancamentoJson(LANC_PREVISTO)), ok(lancamentoJson(LANC_EFETIVADO)));
    await expect(pagarLancamentoAction(LANC_PREVISTO, { dataPagamento: PASSADO })).rejects.toMatchObject({
      url: `/financas/lancamentos/${LANC_PREVISTO}?aviso=pago`,
    });
    expect(calls.map((c) => c.method)).toEqual(["GET", "PATCH"]);
    expect(calls[1].url).toBe(`http://localhost:8080/familias/${FAMILIA_FICTICIA}/financas/lancamentos/${LANC_PREVISTO}/pagar`);
    expect(JSON.parse(calls[1].body!)).toEqual({ dataPagamento: PASSADO });
  });

  it.each([
    ["cancelado", LANC_CANCELADO],
    ["efetivado (pagamento repetido)", LANC_EFETIVADO],
  ])("não envia o PATCH para lançamento %s", async (_nome, id) => {
    respond(ok(lancamentoJson(id)));
    const r = await pagarLancamentoAction(id, { dataPagamento: PASSADO });
    expect(r).toMatchObject({ ok: false, kind: "conflict" });
    expect(calls.map((c) => c.method)).toEqual(["GET"]);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("409 da API não vira sucesso", async () => {
    respond(ok(lancamentoJson(LANC_PREVISTO)), new Response(null, { status: 409 }));
    const r = await pagarLancamentoAction(LANC_PREVISTO, { dataPagamento: PASSADO });
    expect(r).toMatchObject({ ok: false, kind: "conflict", message: expect.stringContaining("Nada foi alterado") });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("recusa data futura, data inválida e identificador adulterado sem chamar a API", async () => {
    respond();
    expect(await pagarLancamentoAction(LANC_PREVISTO, { dataPagamento: "2999-01-01" })).toMatchObject({
      ok: false,
      fieldErrors: { dataPagamento: expect.any(String) },
    });
    expect(await pagarLancamentoAction(LANC_PREVISTO, { dataPagamento: "31/12/2026" })).toMatchObject({ ok: false, kind: "invalid_input" });
    expect(await pagarLancamentoAction("../outra-familia", { dataPagamento: PASSADO })).toMatchObject({ ok: false });
    expect(calls).toHaveLength(0);
  });

  it("sem família identificada nada é enviado", async () => {
    respond();
    mocks.access.mockResolvedValue({ ok: false, failure: { reason: "familia" } });
    expect(await pagarLancamentoAction(LANC_PREVISTO, { dataPagamento: PASSADO })).toMatchObject({ ok: false, kind: "unavailable" });
    expect(calls).toHaveLength(0);
  });
});

describe("edição conforme a situação", () => {
  it("só lançamento previsto pode ser editado ou pago", () => {
    expect([podeEditar("PREVISTO"), podeEditar("EFETIVADO"), podeEditar("CANCELADO")]).toEqual([true, false, false]);
    expect([podePagar("PREVISTO"), podePagar("EFETIVADO"), podePagar("CANCELADO")]).toEqual([true, false, false]);
    expect(motivoBloqueio("PREVISTO")).toBeNull();
    expect(motivoBloqueio("EFETIVADO")).toMatch(/efetivado não pode ser editado/);
    expect(motivoBloqueio("CANCELADO")).toMatch(/definitivo/);
  });

  it.each([
    ["efetivado", LANC_EFETIVADO],
    ["cancelado", LANC_CANCELADO],
  ])("a Server Action não envia o PUT de lançamento %s", async (_nome, id) => {
    respond(ok(lancamentoJson(id)));
    const r = await salvarLancamentoAction(id, VALORES);
    expect(r).toMatchObject({ ok: false, kind: "conflict" });
    expect(calls.map((c) => c.method)).toEqual(["GET"]);
  });
});

describe("filtros de conta e categoria (locais)", () => {
  const lista = parseLancamentos(json(LANCAMENTOS_JSON), FAMILIA_FICTICIA)!;

  it("lê da URL somente UUIDs e preserva na query de retorno", () => {
    const f = lerFiltros({ mes: "2026-11", conta: CONTA_CORRENTE.toUpperCase(), categoria: "x' OR 1=1" }, "2026-11");
    expect(f).toMatchObject({ contaId: CONTA_CORRENTE, categoriaId: null });
    expect(temFiltroLocal(f)).toBe(true);
    expect(filtrosParaQuery(f)).toBe(`mes=2026-11&conta=${CONTA_CORRENTE}`);
    expect(temFiltroLocal(lerFiltros({}, "2026-11"))).toBe(false);
  });

  it("filtra a lista carregada por categoria e por conta", () => {
    expect(aplicarFiltrosLocais(lista, { categoriaId: CAT_SALARIO }).map((l) => l.id)).toEqual([LANC_EFETIVADO]);
    expect(aplicarFiltrosLocais(lista, { contaId: lista[0].contaId }).length).toBe(lista.filter((l) => l.contaId === lista[0].contaId).length);
    expect(aplicarFiltrosLocais(lista, { contaId: "d0000000-0000-4000-8000-0000000000ff" })).toEqual([]);
  });
});

describe("PagamentoDialog", () => {
  const props = { id: LANC_PREVISTO, descricao: "Conta de luz", valor: "R$ 189,90", vencimento: "05/11/2026", hoje: "2026-11-11" };

  it("mostra os dados, confirma com a data e não trata recusa como sucesso", async () => {
    const user = userEvent.setup();
    const pagar = vi.fn().mockResolvedValue({ ok: false, kind: "conflict", message: "A API recusou o pagamento.", fieldErrors: {} });
    render(<PagamentoDialog {...props} pagar={pagar} />);

    await user.click(screen.getByRole("button", { name: "Registrar pagamento de Conta de luz" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Conta de luz");
    expect(dialog).toHaveTextContent("R$ 189,90");
    expect(dialog).toHaveTextContent("05/11/2026");
    expect(dialog).toHaveTextContent(/Não movimenta dinheiro/);
    expect(screen.getByLabelText(/Data do pagamento/)).toHaveValue("2026-11-11");

    await user.click(screen.getByRole("button", { name: "Confirmar pagamento" }));
    expect(pagar).toHaveBeenCalledWith(LANC_PREVISTO, { dataPagamento: "2026-11-11" }, "detalhe");
    expect(await screen.findByRole("alert")).toHaveTextContent("A API recusou o pagamento.");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("cancelar fecha sem chamar a ação", async () => {
    const user = userEvent.setup();
    const pagar = vi.fn();
    render(<PagamentoDialog {...props} pagar={pagar} />);
    await user.click(screen.getByRole("button", { name: /Registrar pagamento/ }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(pagar).not.toHaveBeenCalled();
  });
});
