import { render, screen, within } from "@testing-library/react";
import { FileText } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FAMILIA_FICTICIA, LANCAMENTOS_JSON, LANC_EFETIVADO, LANC_PREVISTO, USUARIO_ATUAL, json, lancamentoJson } from "@/test/fixtures/financas";

/** Testes SIMULADOS da agenda de pagamentos: dados fictícios, `fetch` substituído. */

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
}));
vi.mock("@/features/familia/access", () => ({ resolveFamilyAccess: mocks.access }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/features/financas/actions", () => ({ pagarLancamentoAction: vi.fn() }));

import { parseLancamentos } from "@/features/financas/parse";

import { diasEntre, lerSituacao, montarAgenda } from "./agenda";
import { AgendaLista } from "./components/agenda-lista";
import { AgendaResumo } from "./components/agenda-resumo";

const lista = () => parseLancamentos(json(LANCAMENTOS_JSON), FAMILIA_FICTICIA)!;
const nomes = { contas: new Map<string, string>(), categorias: new Map<string, string>(), imoveis: new Map<number, string>() };

beforeEach(() => {
  mocks.access.mockResolvedValue({ ok: true, user: { id: USUARIO_ATUAL, email: null }, accessToken: "t", familiaId: FAMILIA_FICTICIA });
});
afterEach(() => vi.clearAllMocks());

describe("agenda de pagamentos", () => {
  it("separa vencidos, a vencer e efetivados e soma por tipo sem ponto flutuante", () => {
    const a = montarAgenda(lista(), "2026-11-06");
    expect(a.vencidos.map((l) => l.id)).toEqual([LANC_PREVISTO]);
    expect(a.aVencer).toHaveLength(0);
    expect(a.efetivados.map((l) => l.id)).toEqual([LANC_EFETIVADO]);
    expect(a.totais.vencidos.DESPESA).toEqual({ quantidade: 1, valor: BigInt(18990) });
    expect(a.totais.efetivados.RECEITA).toEqual({ quantidade: 1, valor: BigInt(840000) });
    // Cancelado não entra em nenhum grupo.
    expect([...a.vencidos, ...a.aVencer, ...a.efetivados].some((l) => l.status === "CANCELADO")).toBe(false);
  });

  it("vencimento de hoje ainda está a vencer", () => {
    const a = montarAgenda(lista(), "2026-11-05");
    expect(a.aVencer.map((l) => l.id)).toEqual([LANC_PREVISTO]);
  });

  it("lê a situação da URL com valor seguro e calcula dias entre datas civis", () => {
    expect(lerSituacao("vencidos")).toBe("vencidos");
    expect(lerSituacao("<script>")).toBe("pendentes");
    expect(diasEntre("2026-11-06", "2026-11-05")).toBe(-1);
    expect(diasEntre("2026-02-27", "2026-03-01")).toBe(2);
  });

  it("lista mostra atraso e ação de pagamento só para previstos", () => {
    const a = montarAgenda(lista(), "2026-11-08");
    render(
      <>
        <AgendaLista id="v" titulo="Vencidos" icon={FileText} itens={a.vencidos} vazio="Nada" hoje="2026-11-08" nomes={nomes} />
        <AgendaLista id="e" titulo="Efetivados" icon={FileText} itens={a.efetivados} vazio="Nada" hoje="2026-11-08" nomes={nomes} />
      </>,
    );
    const vencidos = screen.getByRole("region", { name: /Vencidos/ });
    expect(within(vencidos).getByText(/venceu há 3 dias/)).toBeInTheDocument();
    expect(within(vencidos).getByRole("button", { name: /Registrar pagamento de Conta de luz/ })).toBeInTheDocument();
    const efetivados = screen.getByRole("region", { name: /Efetivados/ });
    expect(within(efetivados).queryByRole("button")).toBeNull();
    expect(within(efetivados).getByText(/Recebido em/)).toBeInTheDocument();
  });

  it("resumo deixa claro que não é saldo bancário", () => {
    render(<AgendaResumo agenda={montarAgenda(lista(), "2026-11-06")} />);
    expect(screen.getByText(/Não representam saldo bancário/)).toBeInTheDocument();
  });
});

describe("retorno após o pagamento", () => {
  it("volta para /pagamentos só quando pedido, e ignora destinos arbitrários", async () => {
    vi.doUnmock("@/features/financas/actions");
    vi.resetModules();
    vi.stubEnv("SPRING_API_BASE_URL", "http://localhost:8080");
    const { pagarLancamentoAction } = await import("@/features/financas/actions");
    const ok = (b: string) => new Response(b, { status: 200, headers: { "Content-Type": "application/json" } });
    const queue = [ok(lancamentoJson(LANC_PREVISTO)), ok(lancamentoJson(LANC_EFETIVADO)), ok(lancamentoJson(LANC_PREVISTO)), ok(lancamentoJson(LANC_EFETIVADO))];
    vi.stubGlobal("fetch", vi.fn(async () => queue.shift()!));

    await expect(pagarLancamentoAction(LANC_PREVISTO, { dataPagamento: "2026-01-10" }, "pagamentos")).rejects.toMatchObject({ url: "/pagamentos?aviso=pago" });
    await expect(pagarLancamentoAction(LANC_PREVISTO, { dataPagamento: "2026-01-10" }, "https://externo.example")).rejects.toMatchObject({
      url: `/financas/lancamentos/${LANC_PREVISTO}?aviso=pago`,
    });
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});
