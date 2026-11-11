import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FAMILIA_FICTICIA } from "@/test/fixtures/financas";
import { IMOVEIS_LISTA_JSON, IMOVEL_CASA, IMOVEL_CASA_JSON } from "@/test/fixtures/imoveis";
import { parseJsonPreservingNumbers } from "@/lib/api/json";

/**
 * Testes SIMULADOS do módulo de imóveis: `fetch` e o acesso são dublês;
 * nenhuma requisição sai para o Spring real.
 */

const mocks = vi.hoisted(() => ({
  family: vi.fn(),
  api: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
}));

vi.mock("@/features/familia/access", () => ({ resolveFamilyAccess: mocks.family, resolveApiAccess: mocks.api }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { atualizarImovelAction, cadastrarImovelAction } from "./actions";
import { lerImovelId } from "./api";
import { ImovelDetalhe } from "./components/imovel-detalhe";
import { ImovelForm } from "./components/imovel-form";
import { ImoveisLista } from "./components/imoveis-lista";
import { enderecoResumido, filtrarImoveis } from "./format";
import { parseImoveis, parseImovel } from "./parse";
import { imovelCadastroPayload, imovelPatchPayload, imovelSchema, imovelValoresIniciais } from "./schemas";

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
const json = (t: string) => parseJsonPreservingNumbers(t);
const casa = () => parseImovel(json(IMOVEL_CASA_JSON))!;

beforeEach(() => {
  calls = [];
  vi.stubEnv("SPRING_API_BASE_URL", "http://localhost:8080");
  const user = { id: "aaaaaaaa-0000-4000-8000-000000000001", email: null };
  mocks.api.mockResolvedValue({ ok: true, user, accessToken: "token-ficticio" });
  mocks.family.mockResolvedValue({ ok: true, user, accessToken: "token-ficticio", familiaId: FAMILIA_FICTICIA });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("contrato de imóveis", () => {
  it("lê o DTO com valores e áreas em centésimos exatos e campos ausentes como null", () => {
    const [c, t] = parseImoveis(json(IMOVEIS_LISTA_JSON))!;
    expect(c).toMatchObject({ id: 7, valorImovel: BigInt(35000000), areaConstruida: BigInt(12050), uf: "SP", cnm: null });
    expect(t).toMatchObject({ valorEntrada: null, areaTerreno: null, createdAt: null });
    expect(parseImovel(json('{"id":"x","descricao":"a"}'))).toBeNull();
    expect(parseImovel(json('{"id":1,"descricao":"a","valorImovel":1.234}'))).toBeNull();
  });

  it("valida identificadores da URL", () => {
    expect(lerImovelId("7")).toBe(7);
    for (const v of ["0", "-1", "1.5", "abc", "../1", "99999999999999999"]) expect(lerImovelId(v)).toBeNull();
  });

  it("valida o formulário com os limites das colunas", () => {
    const base = imovelValoresIniciais(null);
    const r = imovelSchema.safeParse({ ...base, descricao: " ", valorImovel: "" });
    expect(r.success).toBe(false);
    const ok = imovelSchema.safeParse({ ...base, descricao: "Casa", valorImovel: "350.000,00", uf: "sp", areaTerreno: "250,5" });
    expect(ok.success && ok.data).toMatchObject({ valorImovel: BigInt(35000000), uf: "SP", areaTerreno: BigInt(25050), cidade: null });
    expect(imovelSchema.safeParse({ ...base, descricao: "Casa", valorImovel: "10", uf: "XX" }).success).toBe(false);
    expect(imovelSchema.safeParse({ ...base, descricao: "Casa", valorImovel: "-10" }).success).toBe(false);
    expect(imovelSchema.safeParse({ ...base, descricao: "x".repeat(151), valorImovel: "10" }).success).toBe(false);
  });

  it("POST envia o DTO completo com decimais exatos", () => {
    const dados = imovelSchema.parse({ ...imovelValoresIniciais(null), descricao: "Casa", valorImovel: "0,10" });
    const body = JSON.stringify(imovelCadastroPayload(dados));
    expect(body).toContain('"valorImovel":0.10');
    expect(JSON.parse(body)).toMatchObject({ descricao: "Casa", cidade: null, areaTerreno: null });
  });

  it("PATCH envia só o que mudou e não permite apagar campo preenchido", () => {
    const atual = casa();
    const iguais = imovelSchema.parse(imovelValoresIniciais(atual));
    expect(imovelPatchPayload(iguais, atual)).toEqual({ ok: true, body: {} });

    const alterado = imovelSchema.parse({ ...imovelValoresIniciais(atual), numero: "120", valorEntrada: "75.000,00", cnm: "CNM-FIC" });
    const r = imovelPatchPayload(alterado, atual);
    expect(r.ok && Object.keys(r.body).sort()).toEqual(["cnm", "numero", "valorEntrada"]);
    expect(r.ok && JSON.stringify(r.body)).toContain('"valorEntrada":75000.00');

    const apagado = imovelSchema.parse({ ...imovelValoresIniciais(atual), cidade: "" });
    expect(imovelPatchPayload(apagado, atual)).toMatchObject({ ok: false, fieldErrors: { cidade: expect.any(String) } });
  });

  it("busca local ignora acentos e filtra por UF", () => {
    const lista = parseImoveis(json(IMOVEIS_LISTA_JSON))!;
    expect(filtrarImoveis(lista, "sao exemplo", null).map((i) => i.id)).toEqual([7]);
    expect(filtrarImoveis(lista, "", "MG").map((i) => i.id)).toEqual([9]);
    expect(filtrarImoveis(lista, "inexistente", null)).toEqual([]);
    expect(enderecoResumido(lista[1])).toBe("Ribeirão Ilustrativo/MG");
  });
});

describe("Server Actions de imóveis", () => {
  const valores = () => imovelValoresIniciais(casa());
  const familias = (...papeis: string[]) =>
    ok(JSON.stringify(papeis.map((papel, n) => ({ id: `aaaaaaaa-0000-4000-8000-00000000000${n}`, nome: "Família fictícia", papel }))));
  const familiaAdmin = (papel = "ADMIN") => ({
    ok: true,
    user: { id: "aaaaaaaa-0000-4000-8000-000000000001", email: null },
    accessToken: "token-ficticio",
    familiaId: FAMILIA_FICTICIA,
    familia: { familiaId: FAMILIA_FICTICIA, nome: "Família fictícia", papel },
    familias: [],
  });

  beforeEach(() => mocks.family.mockResolvedValue(familiaAdmin()));

  it("cadastro usa a família do servidor e abre o detalhe", async () => {
    respond(ok(IMOVEL_CASA_JSON, 201));
    await expect(cadastrarImovelAction({ ...valores(), descricao: "Casa nova" })).rejects.toMatchObject({
      url: `/imoveis/${IMOVEL_CASA}?aviso=imovel-criado`,
    });
    expect(calls[0]).toMatchObject({ method: "POST", url: `http://localhost:8080/familias/${FAMILIA_FICTICIA}/imoveis` });
  });

  it("cadastro sem família ou por MEMBRO não chama a API; 403 e 409 da API viram mensagens claras", async () => {
    respond(new Response(null, { status: 403 }), new Response(null, { status: 409 }));
    mocks.family.mockResolvedValueOnce({ ok: false, failure: { reason: "familia", contexto: { status: "nenhuma" } } });
    expect(await cadastrarImovelAction(valores())).toMatchObject({ ok: false, kind: "unavailable" });
    mocks.family.mockResolvedValueOnce(familiaAdmin("MEMBRO"));
    expect(await cadastrarImovelAction(valores())).toMatchObject({ ok: false, kind: "forbidden" });
    expect(calls).toHaveLength(0);
    expect(await cadastrarImovelAction(valores())).toMatchObject({ kind: "forbidden", message: expect.stringContaining("administradores") });
    expect(await cadastrarImovelAction(valores())).toMatchObject({ kind: "conflict", message: expect.stringContaining("CNM") });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("edição confere o papel, relê o imóvel e envia PATCH só com o campo alterado", async () => {
    respond(familias("ADMIN"), ok(IMOVEL_CASA_JSON), ok(IMOVEL_CASA_JSON));
    await expect(atualizarImovelAction("7", { ...valores(), numero: "120" })).rejects.toMatchObject({ url: "/imoveis/7?aviso=imovel-editado" });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual(["GET /familias/minhas", "GET /imoveis/7", "PATCH /imoveis/7"]);
    expect(JSON.parse(calls[2].body!)).toEqual({ numero: "120" });
  });

  it("edição bloqueada para MEMBRO ou para quem não é ADMIN em todas as famílias", async () => {
    respond(familias("MEMBRO"), familias("ADMIN", "MEMBRO"));
    expect(await atualizarImovelAction("7", { ...valores(), numero: "120" })).toMatchObject({ ok: false, kind: "forbidden" });
    expect(await atualizarImovelAction("7", { ...valores(), numero: "120" })).toMatchObject({ ok: false, kind: "forbidden" });
    expect(calls.every((c) => c.url.endsWith("/familias/minhas"))).toBe(true);
  });

  it("edição sem mudanças, com campo apagado ou id inválido não envia PATCH", async () => {
    respond(familias("ADMIN"), ok(IMOVEL_CASA_JSON), familias("ADMIN"), ok(IMOVEL_CASA_JSON));
    expect(await atualizarImovelAction("7", valores())).toMatchObject({ ok: false, message: "Nenhuma alteração para salvar." });
    expect(await atualizarImovelAction("7", { ...valores(), cidade: "" })).toMatchObject({ ok: false, fieldErrors: { cidade: expect.any(String) } });
    expect(await atualizarImovelAction("7/../../familias", valores())).toMatchObject({ ok: false, kind: "unavailable" });
    expect(calls.some((c) => c.method === "PATCH")).toBe(false);
  });

  it("404 da API (imóvel de outra família) não vira sucesso", async () => {
    respond(familias("ADMIN"), new Response(null, { status: 404 }));
    expect(await atualizarImovelAction("99", valores())).toMatchObject({ ok: false, kind: "not_found" });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});

describe("telas de imóveis", () => {
  it("lista com valores e áreas formatados e estado vazio", () => {
    const lista = parseImoveis(json(IMOVEIS_LISTA_JSON))!;
    const { unmount } = render(<ImoveisLista imoveis={lista} total={2} filtrado={false} />);
    const link = screen.getByRole("link", { name: /Casa fictícia do Vale/ });
    expect(link).toHaveAttribute("href", "/imoveis/7");
    expect(link.textContent).toMatch(/R\$\s350\.000,00/);
    expect(link.textContent).toContain("120,50 m²");
    unmount();
    render(<ImoveisLista imoveis={[]} total={2} filtrado />);
    expect(screen.getByText("Nenhum imóvel encontrado")).toBeInTheDocument();
  });

  it("detalhe não inventa saldo devedor e mostra a proporção informada", () => {
    render(<ImovelDetalhe imovel={casa()} />);
    expect(screen.getByText("20%")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByText(/não informa saldo devedor/)).toBeInTheDocument();
  });

  it("formulário valida no cliente antes de chamar a ação", async () => {
    const user = userEvent.setup();
    const salvar = vi.fn();
    render(<ImovelForm id={null} inicial={imovelValoresIniciais(null)} salvar={salvar} />);
    await user.click(screen.getByRole("button", { name: "Cadastrar imóvel" }));
    expect(await screen.findByText("Informe a descrição.")).toBeInTheDocument();
    expect(screen.getByText("Informe o valor do imóvel.")).toBeInTheDocument();
    expect(salvar).not.toHaveBeenCalled();
  });
});
