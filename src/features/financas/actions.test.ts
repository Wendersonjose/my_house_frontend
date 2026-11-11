import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CATEGORIAS_JSON, FAMILIA_FICTICIA, LANC_CANCELADO, LANC_PREVISTO, USUARIO_ATUAL, lancamentoJson } from "@/test/fixtures/financas";

/**
 * Testes SIMULADOS: `fetch` e o acesso à família são substituídos por
 * dublês. Nenhuma requisição sai para o Spring real.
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

import {
  criarCategoriaAction,
  criarContaAction,
  desativarCategoriaAction,
  renomearCategoriaAction,
  salvarLancamentoAction,
} from "./actions";

const TOKEN = "token-ficticio";
type Call = { url: string; method: string; body: string | undefined; auth: string | null };
let calls: Call[] = [];

function respond(...responses: Response[]) {
  const queue = [...responses];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL, init: RequestInit) => {
      calls.push({
        url: url.toString(),
        method: String(init.method),
        body: typeof init.body === "string" ? init.body : undefined,
        auth: new Headers(init.headers).get("Authorization"),
      });
      const next = queue.shift();
      if (!next) throw new Error("fetch inesperado");
      return next;
    }),
  );
}

const ok = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "application/json" } });
const objeto = lancamentoJson;

const VALORES = {
  tipo: "DESPESA",
  descricao: "Conta de luz",
  valor: "189,90",
  contaId: "d0000000-0000-4000-8000-000000000001",
  categoriaId: "c0000000-0000-4000-8000-000000000003",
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
  mocks.access.mockResolvedValue({ ok: true, user: { id: USUARIO_ATUAL, email: null }, accessToken: TOKEN, familiaId: FAMILIA_FICTICIA });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("categorias", () => {
  it("valida no servidor antes de chamar a API", async () => {
    respond();
    const r = await criarCategoriaAction({ nome: "  ", tipo: "DESPESA" });
    expect(r).toMatchObject({ ok: false, kind: "invalid_input", fieldErrors: { nome: "Informe o nome." } });
    expect(calls).toHaveLength(0);
    expect(mocks.access).not.toHaveBeenCalled();
  });

  it("não envia nada sem contexto de família", async () => {
    respond();
    mocks.access.mockResolvedValue({ ok: false, failure: { reason: "familia", motivo: "descoberta-pendente" } });
    const r = await criarCategoriaAction({ nome: "Mercado", tipo: "DESPESA" });
    expect(r).toMatchObject({ ok: false, kind: "unavailable" });
    expect(calls).toHaveLength(0);
  });

  it("cria com JWT apenas no cabeçalho e atualiza a tela", async () => {
    respond(ok('{"id":"c0000000-0000-4000-8000-0000000000aa","nome":"Mercado","tipo":"DESPESA","ativa":true}', 201));
    const r = await criarCategoriaAction({ nome: " Mercado ", tipo: "DESPESA" });
    expect(r).toEqual({ ok: true, message: 'Categoria "Mercado" criada.', data: undefined });
    expect(calls[0]).toEqual({
      url: `http://localhost:8080/familias/${FAMILIA_FICTICIA}/financas/categorias`,
      method: "POST",
      body: '{"nome":"Mercado","tipo":"DESPESA"}',
      auth: `Bearer ${TOKEN}`,
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("explica o 409 de nome duplicado (a API responde sem mensagem)", async () => {
    respond(new Response(null, { status: 409 }));
    const r = await criarCategoriaAction({ nome: "Mercado", tipo: "DESPESA" });
    expect(r).toMatchObject({ ok: false, kind: "conflict", message: expect.stringContaining("inclusive entre as desativadas") });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("mapeia erros por campo do TratadorDeErros", async () => {
    respond(ok('{"status":400,"mensagem":"Dados inválidos","erros":[{"campo":"nome","mensagem":"tamanho inválido"}]}', 400));
    const r = await renomearCategoriaAction("c0000000-0000-4000-8000-000000000002", { nome: "Feira" });
    expect(r).toMatchObject({ ok: false, kind: "validation", message: "Dados inválidos", fieldErrors: { nome: "tamanho inválido" } });
    expect(calls[0].method).toBe("PUT");
  });

  it("403 informa falta de acesso sem encerrar a sessão", async () => {
    respond(new Response(null, { status: 403 }));
    const r = await renomearCategoriaAction("c0000000-0000-4000-8000-000000000002", { nome: "Feira" });
    expect(r).toMatchObject({ ok: false, kind: "forbidden", message: expect.stringContaining("não tem acesso") });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("desativa com DELETE (lógico) e redireciona com aviso genérico", async () => {
    respond(new Response(null, { status: 204 }));
    await expect(desativarCategoriaAction("c0000000-0000-4000-8000-000000000002")).rejects.toMatchObject({
      url: "/financas/categorias?aviso=categoria-desativada",
    });
    expect(calls[0]).toMatchObject({ method: "DELETE", body: undefined });
  });

  it("rejeita id fora do formato sem chamar a API", async () => {
    respond();
    expect(await desativarCategoriaAction("../../imoveis")).toMatchObject({ ok: false, kind: "unavailable" });
    expect(calls).toHaveLength(0);
  });
});

describe("contas", () => {
  it("envia saldo inicial como decimal exato", async () => {
    respond(ok('{"id":"d0000000-0000-4000-8000-0000000000aa","nome":"Poupança","tipo":"POUPANCA","saldoInicial":1234.50,"dataSaldoInicial":"2026-11-01","ativa":true}', 201));
    const r = await criarContaAction({ nome: "Poupança", tipo: "POUPANCA", saldoInicial: "1.234,50", dataSaldoInicial: "2026-11-01" });
    expect(r.ok).toBe(true);
    expect(calls[0].body).toBe('{"nome":"Poupança","tipo":"POUPANCA","saldoInicial":1234.50,"dataSaldoInicial":"2026-11-01"}');
  });

  it("falha de rede vira mensagem clara", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed"))));
    const r = await criarContaAction({ nome: "Poupança", tipo: "POUPANCA", saldoInicial: "", dataSaldoInicial: "" });
    expect(r).toMatchObject({ ok: false, kind: "network" });
  });
});

describe("lançamentos", () => {
  it("cria e abre o detalhe com aviso", async () => {
    respond(ok(objeto(LANC_PREVISTO), 201));
    await expect(salvarLancamentoAction(null, VALORES)).rejects.toMatchObject({
      url: `/financas/lancamentos/${LANC_PREVISTO}?aviso=criado`,
    });
    expect(calls[0].method).toBe("POST");
    expect(calls[0].body).toContain('"valor":189.90');
    expect(calls[0].body).toContain('"competencia":"2026-11-01"');
  });

  it("explica o 400 sem corpo das regras de conta, categoria e imóvel", async () => {
    respond(new Response(null, { status: 400 }));
    const r = await salvarLancamentoAction(null, VALORES);
    expect(r).toMatchObject({ ok: false, kind: "validation", message: expect.stringContaining("conta está ativa") });
  });

  it("bloqueia no servidor a efetivação de lançamento cancelado (sem PUT)", async () => {
    respond(ok(objeto(LANC_CANCELADO)));
    const r = await salvarLancamentoAction(LANC_CANCELADO, { ...VALORES, status: "EFETIVADO", efetivadoEm: "2026-11-20" });
    expect(r).toMatchObject({ ok: false, kind: "conflict", fieldErrors: { status: expect.any(String) } });
    expect(calls.map((c) => c.method)).toEqual(["GET"]);
  });

  it("edita com PUT do DTO completo", async () => {
    respond(ok(objeto(LANC_PREVISTO)), ok(objeto(LANC_PREVISTO)));
    await expect(salvarLancamentoAction(LANC_PREVISTO, VALORES)).rejects.toMatchObject({ url: expect.stringContaining("aviso=editado") });
    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT"]);
    expect(Object.keys(JSON.parse(calls[1].body!)).sort()).toEqual(
      ["categoriaId", "competencia", "contaId", "descricao", "efetivadoEm", "imovelId", "observacao", "status", "tipo", "valor", "vencimento"].sort(),
    );
  });

  it("resposta fora do contrato não é tratada como sucesso", async () => {
    respond(ok(CATEGORIAS_JSON, 201));
    const r = await salvarLancamentoAction(null, VALORES);
    expect(r).toMatchObject({ ok: false, kind: "invalid_response" });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
