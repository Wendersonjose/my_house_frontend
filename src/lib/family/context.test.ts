import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Testes SIMULADOS da descoberta de família: `fetch`, cookies e sessão são
 * dublês com dados fictícios. Nenhuma requisição sai para o Spring real.
 */

const A = "aaaaaaaa-0000-4000-8000-00000000000a";
const B = "bbbbbbbb-0000-4000-8000-00000000000b";
const ESTRANHA = "cccccccc-0000-4000-8000-00000000000c";

const mocks = vi.hoisted(() => ({
  cookie: { value: undefined as string | undefined },
  set: vi.fn(),
  api: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (nome: string) => (nome === "mc-familia" && mocks.cookie.value ? { name: nome, value: mocks.cookie.value } : undefined),
    set: mocks.set,
  }),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth/session", () => ({ requireAccessToken: vi.fn() }));
vi.mock("@/features/familia/access", async (original) => ({ ...(await original()), resolveApiAccess: mocks.api }));

import { selecionarFamiliaAction } from "@/features/familia/actions";
import { falhaDeAcesso } from "@/features/familia/falha";

import { contextoDaLista, listarMinhasFamilias, resolveFamilyContext } from "./context";
import { imoveisComoOpcao, podeAlterarImoveis } from "./selecao";

type Call = { url: string; auth: string | null };
let calls: Call[] = [];
function respond(...responses: Response[]) {
  const queue = [...responses];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL, init: RequestInit) => {
      calls.push({ url: url.toString(), auth: new Headers(init.headers).get("Authorization") });
      return queue.shift() ?? new Response(null, { status: 599 });
    }),
  );
}
const ok = (b: string) => new Response(b, { status: 200, headers: { "Content-Type": "application/json" } });
const lista = (...f: [string, string, string][]) => ok(JSON.stringify(f.map(([id, nome, papel]) => ({ id, nome, papel }))));
const fam = (familiaId: string, papel = "ADMIN") => ({ familiaId, nome: "Família fictícia", papel, ativa: true });

beforeEach(() => {
  calls = [];
  mocks.cookie.value = undefined;
  vi.stubEnv("SPRING_API_BASE_URL", "http://localhost:8080");
  mocks.api.mockResolvedValue({ ok: true, user: { id: "u", email: null }, accessToken: "token-ficticio" });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("GET /familias/minhas", () => {
  it("consulta com o Bearer da sessão e lê { id, nome, papel }", async () => {
    respond(lista([A, "Família Alfa", "ADMIN"]));
    const r = await listarMinhasFamilias("token-ficticio");
    expect(calls[0]).toEqual({ url: "http://localhost:8080/familias/minhas", auth: "Bearer token-ficticio" });
    expect(r).toMatchObject({ ok: true, data: [{ familiaId: A, nome: "Família Alfa", papel: "ADMIN" }] });
  });

  it("resposta fora do contrato, 401 e indisponibilidade viram erro, nunca família", async () => {
    respond(ok('[{"id":"x"}]'), new Response(null, { status: 401 }), new Response(null, { status: 503 }));
    expect(await listarMinhasFamilias("t")).toMatchObject({ ok: false, error: { kind: "invalid_response" } });
    expect(await resolveFamilyContext("t2")).toMatchObject({ status: "erro", error: { kind: "unauthorized" } });
    expect(await resolveFamilyContext("t3")).toMatchObject({ status: "erro", error: { kind: "server" } });
  });
});

describe("escolha da família", () => {
  it("uma família ativa: seleção automática com nome e papel", () => {
    expect(contextoDaLista([fam(A)], null)).toMatchObject({ status: "selecionada", automatica: true, familia: { familiaId: A, papel: "ADMIN" } });
  });

  it("várias famílias: pede escolha; com cookie válido usa a preferência", async () => {
    expect(contextoDaLista([fam(A), fam(B)], null)).toMatchObject({ status: "escolher" });
    respond(lista([A, "Alfa", "ADMIN"], [B, "Beta", "MEMBRO"]));
    mocks.cookie.value = B;
    expect(await resolveFamilyContext("t-b")).toMatchObject({ status: "selecionada", familia: { familiaId: B, papel: "MEMBRO" }, automatica: false });
  });

  it("cookie com família estranha (adulterado ou vínculo encerrado) é ignorado", async () => {
    respond(lista([A, "Alfa", "ADMIN"]), lista([A, "Alfa", "ADMIN"], [B, "Beta", "MEMBRO"]));
    mocks.cookie.value = ESTRANHA;
    expect(await resolveFamilyContext("t-x1")).toMatchObject({ status: "selecionada", familia: { familiaId: A } });
    expect(await resolveFamilyContext("t-x2")).toMatchObject({ status: "escolher" });
  });

  it("sem vínculo ativo: nenhuma família e nenhuma autorização", async () => {
    respond(ok("[]"));
    expect(await resolveFamilyContext("t-vazio")).toEqual({ status: "nenhuma" });
    expect(falhaDeAcesso({ reason: "familia", contexto: { status: "nenhuma" } })).toMatchObject({ kind: "unavailable" });
    expect(falhaDeAcesso({ reason: "familia", contexto: { status: "erro", error: { kind: "unauthorized", status: 401, message: null, fieldErrors: [] } } })).toMatchObject({
      kind: "unauthorized",
    });
  });

  it("regras de imóveis por papel e quantidade de famílias", () => {
    expect(podeAlterarImoveis([fam(A)])).toBe(true);
    expect(podeAlterarImoveis([fam(A, "MEMBRO")])).toBe(false);
    expect(podeAlterarImoveis([fam(A), fam(B, "MEMBRO")])).toBe(false);
    expect(podeAlterarImoveis([])).toBe(false);
    expect(imoveisComoOpcao([fam(A)])).toBe(true);
    expect(imoveisComoOpcao([fam(A), fam(B)])).toBe(false);
  });
});

describe("selecionarFamiliaAction", () => {
  it("grava cookie httpOnly só para família devolvida pela API e volta ao destino seguro", async () => {
    respond(lista([A, "Alfa", "ADMIN"], [B, "Beta", "MEMBRO"]));
    await expect(selecionarFamiliaAction(B.toUpperCase(), "/financas")).rejects.toMatchObject({ url: "/financas" });
    expect(mocks.set).toHaveBeenCalledWith("mc-familia", B, expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" }));
  });

  it("recusa família fora da lista, identificador inválido e destino externo", async () => {
    respond(lista([A, "Alfa", "ADMIN"]), lista([A, "Alfa", "ADMIN"]));
    expect(await selecionarFamiliaAction(ESTRANHA)).toMatchObject({ ok: false, kind: "forbidden" });
    expect(await selecionarFamiliaAction("../../x")).toMatchObject({ ok: false, kind: "unavailable" });
    expect(mocks.set).not.toHaveBeenCalled();
    await expect(selecionarFamiliaAction(A, "https://externo.example")).rejects.toMatchObject({ url: "/painel" });
  });
});
