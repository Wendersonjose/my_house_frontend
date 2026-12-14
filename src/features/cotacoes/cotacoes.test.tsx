import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseJsonPreservingNumbers } from "@/lib/api/json";
import { FAMILIA_FICTICIA, USUARIO_ATUAL } from "@/test/fixtures/financas";

/**
 * Testes SIMULADOS do módulo de cotações: `fetch`, acesso e navegação são
 * dublês; dados fictícios. Nenhuma requisição sai para o Spring real.
 */

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  refresh: vi.fn(),
  replace: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
}));
vi.mock("@/features/familia/access", () => ({ resolveFamilyAccess: mocks.access }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, useRouter: () => ({ replace: mocks.replace }) }));

import { alterarSelecaoAction, excluirItemAction, salvarCotacaoAction, salvarItemAction } from "./actions";
import { ComparacaoCotacoes } from "./components/comparacao";
import { CotacaoItensTabela } from "./components/cotacao-detalhe";
import { CotacaoForm } from "./components/cotacao-form";
import { ExcluirItem } from "./components/excluir-item";
import { ItemDialog } from "./components/item-dialog";
import { SelecaoToggle } from "./components/selecao-toggle";
import { parseCotacao, parseCotacoes, parseFornecedores } from "./parse";
import {
  aplicarFiltrosCotacao,
  lerFiltrosCotacao,
  lerIdsComparacao,
  montarComparacao,
  podeExcluirItem,
  podeSelecionar,
  resumirCotacoes,
} from "./regras";
import { atualizacaoCotacaoPayload, cadastroCotacaoPayload, cotacaoAtualizacaoSchema, cotacaoSchema, itemPayload, itemSchema, valoresIniciaisCotacao } from "./schemas";

const M = "90000000-0000-4000-8000-000000000001";
const OUTRA_FAMILIA = "b0000000-0000-4000-8000-000000000999";
const C = (n: number) => `c1000000-0000-4000-8000-00000000000${n}`;
const F = (n: number) => `f1000000-0000-4000-8000-00000000000${n}`;
const I = (n: number) => `a1000000-0000-4000-8000-00000000000${n}`;

const itemJ = (n: number, descricao: string, unidade: string, q: string, v: string, sub: string, marca: string | null = null) =>
  `{"id":"${I(n)}","descricao":${JSON.stringify(descricao)},"marca":${JSON.stringify(marca)},"unidade":"${unidade}","quantidade":${q},"valorUnitario":${v},"subtotal":${sub}}`;

const detalheJ = (
  n: number,
  o: { nome?: string; total: string; selecionada: boolean; itens: string[]; familia?: string; manutencao?: string; observacao?: string | null },
) =>
  `{"id":"${C(n)}","familiaId":"${o.familia ?? FAMILIA_FICTICIA}","manutencaoId":"${o.manutencao ?? M}","fornecedorId":"${F(n)}",` +
  `"nomeFornecedor":${JSON.stringify(o.nome ?? `Fornecedor fictício ${n}`)},"numeroOrcamento":null,"dataCotacao":"2026-12-0${n}",` +
  `"valorTotal":${o.total},"selecionada":${o.selecionada},"observacao":${JSON.stringify(o.observacao ?? null)},` +
  `"criadoEm":"2026-12-03T13:11:16Z","atualizadoEm":"2026-12-09T12:11:56Z","itens":[${o.itens.join(",")}]}`;

const resumoJ = (n: number, nome: string, total: string, selecionada: boolean, data: string, manutencao = M) =>
  `{"id":"${C(n)}","manutencaoId":"${manutencao}","fornecedorId":"${F(n)}","nomeFornecedor":${JSON.stringify(nome)},"numeroOrcamento":null,"dataCotacao":"${data}","valorTotal":${total},"selecionada":${selecionada}}`;

// Exemplo da especificação: duas propostas selecionadas ao mesmo tempo (material + mão de obra).
const LISTA = `[${[
  resumoJ(1, "Fornecedor de madeira (fictício)", "2581.00", true, "2026-12-03"),
  resumoJ(2, "Pedreiro (fictício)", "1200.00", true, "2026-12-05"),
  resumoJ(3, "Outra madeireira (fictícia)", "1579.00", false, "2026-12-01"),
  resumoJ(4, "Outro pedreiro (fictício)", "2000.00", false, "2026-12-04"),
].join(",")}]`;
const lista = () => parseCotacoes(parseJsonPreservingNumbers(LISTA), M)!;

const TELHA = itemJ(1, "Telha branca americana", "UN", "240.000", "4.00", "960.00");
const detalhe = (o: Parameters<typeof detalheJ>[1], n = 1) => parseCotacao(parseJsonPreservingNumbers(detalheJ(n, o)), FAMILIA_FICTICIA, M)!;

const manutJ = (status: string) =>
  JSON.stringify({
    id: M,
    familiaId: FAMILIA_FICTICIA,
    imovelId: 7,
    autorUsuarioId: USUARIO_ATUAL,
    titulo: "Cobertura da varanda (fictícia)",
    descricao: null,
    ambiente: null,
    tipo: "REFORMA",
    prioridade: "MEDIA",
    status,
    valorEstimado: null,
    dataPrevista: null,
    dataInicio: null,
    dataConclusao: null,
    observacao: null,
    criadoEm: "2026-12-01T12:00:00Z",
    atualizadoEm: "2026-12-01T12:00:00Z",
  });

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
/** Erro padrão do Spring Boot com include-message=never: sem mensagem. */
const springErro = (status: number) =>
  new Response(JSON.stringify({ timestamp: "2026-12-14T12:00:00Z", status, error: "Erro", path: "/x" }), { status, headers: { "Content-Type": "application/json" } });
const BASE = `http://localhost:8080/familias/${FAMILIA_FICTICIA}/manutencoes/${M}/cotacoes`;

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
  it("lê listagem e detalhe com valores exatos; quantidade com 3 casas", () => {
    expect(lista()[0]).toMatchObject({ valorTotal: BigInt(258100), selecionada: true, dataCotacao: "2026-12-03" });
    const c = detalhe({ total: "960.00", selecionada: true, itens: [TELHA] });
    expect(c.itens[0]).toMatchObject({ quantidade: BigInt(240000), valorUnitario: BigInt(400), subtotal: BigInt(96000), marca: null });
  });

  it("recusa dados de outra família ou de outra manutenção", () => {
    const outra = detalheJ(1, { total: "0.00", selecionada: false, itens: [], familia: OUTRA_FAMILIA });
    expect(parseCotacao(parseJsonPreservingNumbers(outra), FAMILIA_FICTICIA, M)).toBeNull();
    const outraManut = `[${resumoJ(1, "X", "1.00", false, "2026-12-01", "90000000-0000-4000-8000-000000000002")}]`;
    expect(parseCotacoes(parseJsonPreservingNumbers(outraManut), M)).toBeNull();
    const forn = `[{"id":"${F(1)}","familiaId":"${OUTRA_FAMILIA}","nome":"X","telefone":null,"email":null,"observacao":null,"criadoEm":"2026-12-01T12:00:00Z"}]`;
    expect(parseFornecedores(parseJsonPreservingNumbers(forn), FAMILIA_FICTICIA)).toBeNull();
  });

  it("recusa resposta de outra cotação, itens repetidos e item fora do esperado", () => {
    const j = (itens: string[]) => parseJsonPreservingNumbers(detalheJ(1, { total: "960.00", selecionada: false, itens }));
    expect(parseCotacao(j([TELHA]), FAMILIA_FICTICIA, M, C(1))).not.toBeNull();
    // Id em maiúsculas é o mesmo UUID.
    expect(parseCotacao(j([TELHA]), FAMILIA_FICTICIA, M, C(1).toUpperCase())).not.toBeNull();
    expect(parseCotacao(j([TELHA]), FAMILIA_FICTICIA, M, C(2))).toBeNull();
    expect(parseCotacao(j([TELHA, TELHA]), FAMILIA_FICTICIA, M, C(1))).toBeNull();
    expect(parseCotacao(j([TELHA]), FAMILIA_FICTICIA, M, C(1), { id: I(1), presente: true })).not.toBeNull();
    expect(parseCotacao(j([TELHA]), FAMILIA_FICTICIA, M, C(1), { id: I(1), presente: false })).toBeNull();
    expect(parseCotacao(j([]), FAMILIA_FICTICIA, M, C(1), { id: I(1), presente: true })).toBeNull();
    const semId = parseJsonPreservingNumbers(detalheJ(1, { total: "0.00", selecionada: false, itens: [] }).replace(`"id":"${C(1)}"`, '"id":"../../admin"'));
    expect(parseCotacao(semId, FAMILIA_FICTICIA, M)).toBeNull();
  });

  it("payloads: cadastro com fornecedor; PUT sem fornecedor; nunca valor total; decimais exatos no item", () => {
    const v = { fornecedorId: F(1), numeroOrcamento: "ORC-001", dataCotacao: "2026-12-14", observacao: "" };
    const post = cadastroCotacaoPayload(cotacaoSchema.parse(v));
    expect(post).toEqual({ fornecedorId: F(1), numeroOrcamento: "ORC-001", dataCotacao: "2026-12-14", observacao: null });
    expect(Object.keys(atualizacaoCotacaoPayload(cotacaoAtualizacaoSchema.parse(v))).sort()).toEqual(["dataCotacao", "numeroOrcamento", "observacao"]);
    const item = itemSchema.parse({ descricao: " Telha branca americana ", marca: "", unidade: "UN", quantidade: "240", valorUnitario: "4,00" });
    expect(JSON.stringify(itemPayload(item))).toBe('{"descricao":"Telha branca americana","marca":null,"unidade":"UN","quantidade":240.000,"valorUnitario":4.00}');
  });

  it("valida os limites dos DTOs", () => {
    const base = { descricao: "Telha", marca: "", unidade: "UN", quantidade: "1", valorUnitario: "1,00" };
    const erro = (o: Partial<typeof base>) => !itemSchema.safeParse({ ...base, ...o }).success;
    expect(erro({ quantidade: "0" })).toBe(true);
    expect(erro({ quantidade: "-2" })).toBe(true);
    expect(erro({ quantidade: "1,2345" })).toBe(true);
    expect(erro({ quantidade: "1.000.000.000" })).toBe(true);
    expect(erro({ valorUnitario: "-1" })).toBe(true);
    expect(erro({ valorUnitario: "1,001" })).toBe(true);
    expect(erro({ unidade: "x".repeat(21) })).toBe(true);
    expect(erro({ descricao: "   " })).toBe(true);
    expect(erro({ marca: "x".repeat(101) })).toBe(true);
    expect(erro({ quantidade: "999.999.999", valorUnitario: "999.999,99" })).toBe(true); // subtotal acima do limite
    expect(erro({ valorUnitario: "0" })).toBe(false); // valor zero é aceito pela API
    expect(cotacaoSchema.safeParse({ fornecedorId: "", numeroOrcamento: "", dataCotacao: "2026-12-14", observacao: "" }).success).toBe(false);
    expect(cotacaoSchema.safeParse({ fornecedorId: F(1), numeroOrcamento: "x".repeat(61), dataCotacao: "2026-12-14", observacao: "" }).success).toBe(false);
    expect(cotacaoSchema.safeParse({ fornecedorId: F(1), numeroOrcamento: "", dataCotacao: "", observacao: "" }).success).toBe(false);
    expect(valoresIniciaisCotacao(null, "2026-12-14").dataCotacao).toBe("2026-12-14");
  });
});

describe("regras", () => {
  it("soma TODAS as selecionadas (seleção múltipla) e compara com a estimativa", () => {
    const r = resumirCotacoes(lista(), BigInt(400000));
    expect(r).toMatchObject({ total: 4, selecionadas: 2, totalSelecionado: BigInt(378100), estimado: BigInt(400000), diferenca: BigInt(21900) });
    expect(resumirCotacoes(lista(), null).diferenca).toBeNull();
  });

  it("filtra por fornecedor e seleção e ordena por data, fornecedor e valor", () => {
    const l = lista();
    expect(aplicarFiltrosCotacao(l, lerFiltrosCotacao({ situacao: "selecionadas" })).map((c) => c.id)).toEqual([C(2), C(1)]);
    expect(aplicarFiltrosCotacao(l, lerFiltrosCotacao({ situacao: "nao-selecionadas", ordem: "valor-menor" })).map((c) => c.id)).toEqual([C(3), C(4)]);
    expect(aplicarFiltrosCotacao(l, lerFiltrosCotacao({ fornecedor: F(4) })).map((c) => c.id)).toEqual([C(4)]);
    expect(aplicarFiltrosCotacao(l, lerFiltrosCotacao({ ordem: "fornecedor" }))[0].nomeFornecedor).toBe("Fornecedor de madeira (fictício)");
    expect(lerFiltrosCotacao({ fornecedor: "<script>", situacao: "x", ordem: "y" })).toEqual({ fornecedor: "", situacao: "todas", ordem: "data" });
  });

  it("espelha as regras do backend para seleção e exclusão de item", () => {
    expect(podeSelecionar({ itens: [] })).toBe(false);
    const umItem = detalhe({ total: "960.00", selecionada: true, itens: [TELHA] });
    expect(podeExcluirItem(umItem)).toBe(false);
    expect(podeExcluirItem({ ...umItem, selecionada: false })).toBe(true);
  });

  it("compara só itens com descrição e unidade idênticas (sem equivalência por semelhança)", () => {
    const a = detalhe({ total: "0.00", selecionada: false, itens: [itemJ(1, "Tinta acrílica fosca 18L", "UN", "6", "389.90", "2339.40", "Marca A")] }, 1);
    const b = detalhe({ total: "0.00", selecionada: false, itens: [itemJ(2, "tinta acrílica  fosca 18l", "un", "6", "412.00", "2472.00", " marca  a ")] }, 2);
    const c = detalhe({ total: "0.00", selecionada: false, itens: [itemJ(3, "Tinta acrilica fosca 18L", "UN", "6", "300.00", "1800.00")] }, 3);
    const linhas = montarComparacao([a, b, c]);
    const igual = linhas.find((l) => l.comparavel)!;
    expect(igual.celulas.map((x) => x.diferencaUnitario)).toEqual([BigInt(0), BigInt(2210), null]);
    // Sem acento é outro texto: não vira "equivalente".
    expect(linhas.filter((l) => !l.comparavel)).toHaveLength(1);
  });

  it("compara valor só entre propostas da mesma marca; sem marca não equivale a marca informada", () => {
    const umItem = (n: number, v: string, marca: string | null) => itemJ(n, "Tinta acrílica fosca 18L", "UN", "1", v, v, marca);
    const cot = (n: number, v: string, marca: string | null) => detalhe({ total: v, selecionada: false, itens: [umItem(n, v, marca)] }, n);

    const diferentes = montarComparacao([cot(1, "389.90", "Marca A"), cot(2, "412.00", "Marca B")])[0];
    expect(diferentes).toMatchObject({ comparavel: false, motivo: "marcas-diferentes" });
    expect(diferentes.celulas.map((c) => c.diferencaUnitario)).toEqual([null, null]);

    const semMarca = montarComparacao([cot(1, "389.90", "Marca A"), cot(2, "300.00", null)])[0];
    expect(semMarca).toMatchObject({ comparavel: false, motivo: "marcas-diferentes" });

    const ambasSem = montarComparacao([cot(1, "389.90", null), cot(2, "300.00", "")])[0];
    expect(ambasSem.comparavel).toBe(true);
    expect(ambasSem.celulas.map((c) => c.diferencaUnitario)).toEqual([BigInt(8990), BigInt(0)]);

    // Três propostas: A e A comparadas entre si; B fica de fora.
    const misto = montarComparacao([cot(1, "389.90", "Marca A"), cot(2, "412.00", "marca a"), cot(3, "100.00", "Marca B")])[0];
    expect(misto.comparavel).toBe(true);
    expect(misto.celulas.map((c) => c.diferencaUnitario)).toEqual([BigInt(0), BigInt(2210), null]);

    expect(montarComparacao([cot(1, "389.90", "Marca A")])[0].motivo).toBe("uma-proposta");
  });

  it("observações: limite de 5.000 caracteres com mensagem clara", () => {
    const v = { fornecedorId: F(1), numeroOrcamento: "", dataCotacao: "2026-12-14" };
    expect(cotacaoSchema.safeParse({ ...v, observacao: "x".repeat(5000) }).success).toBe(true);
    const r = cotacaoSchema.safeParse({ ...v, observacao: "x".repeat(5001) });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("Use no máximo 5.000 caracteres.");
    // Espaços das pontas não contam.
    expect(cotacaoSchema.safeParse({ ...v, observacao: ` ${"x".repeat(5000)} ` }).success).toBe(true);
  });

  it("ids de comparação: só UUIDs, sem repetição, no máximo 4", () => {
    expect(lerIdsComparacao([C(1), C(1), "x", `${C(2)},${C(3)}`, C(4), C(5)])).toEqual([C(1), C(2), C(3), C(4)]);
    expect(lerIdsComparacao(undefined)).toEqual([]);
  });
});

describe("Server Actions (fetch simulado)", () => {
  it("selecionar: PUT sem corpo, só na cotação escolhida, e recarrega a tela", async () => {
    respond(ok(detalheJ(2, { nome: "Pedreiro (fictício)", total: "1200.00", selecionada: true, itens: [TELHA] })));
    const r = await alterarSelecaoAction(M, C(2), true);
    expect(calls).toEqual([{ url: `${BASE}/${C(2)}/selecionar`, method: "PUT", body: undefined }]);
    expect(r).toMatchObject({ ok: true });
    expect(r.message).toMatch(/Pedreiro.*outras seleções foram mantidas/);
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("desmarcar usa a rota própria", async () => {
    respond(ok(detalheJ(1, { total: "960.00", selecionada: false, itens: [TELHA] })));
    await alterarSelecaoAction(M, C(1), false);
    expect(calls[0]).toMatchObject({ url: `${BASE}/${C(1)}/desmarcar`, method: "PUT" });
  });

  it("409 ao selecionar: só diz 'sem itens' ou 'encerrada' quando a consulta confirma", async () => {
    respond(springErro(409), ok(manutJ("EM_COTACAO")), ok(detalheJ(1, { total: "0.00", selecionada: false, itens: [] })));
    const semItens = await alterarSelecaoAction(M, C(1), true);
    expect(semItens).toMatchObject({ ok: false, kind: "conflict" });
    expect(semItens.message).toMatch(/sem itens/);
    expect(calls[1]).toMatchObject({ method: "GET", url: `http://localhost:8080/familias/${FAMILIA_FICTICIA}/manutencoes/${M}` });
    expect(calls[2]).toMatchObject({ method: "GET", url: `${BASE}/${C(1)}` });

    calls = [];
    respond(springErro(409), ok(manutJ("CONCLUIDA")));
    const encerrada = await alterarSelecaoAction(M, C(1), true);
    expect(encerrada.message).toMatch(/somente leitura/);
    expect(calls).toHaveLength(2);
  });

  it("409 com causa não confirmada: mensagem genérica, sem inventar motivo", async () => {
    // A cotação já tem itens: "sem itens" não se confirma.
    respond(springErro(409), ok(manutJ("EM_COTACAO")), ok(detalheJ(1, { total: "960.00", selecionada: false, itens: [TELHA] })));
    const comItens = await alterarSelecaoAction(M, C(1), true);
    expect(comItens.message).toMatch(/conflito.*não foi feita.*Atualize a página/);
    expect(comItens.message).not.toMatch(/sem itens|somente leitura/);

    // Falha ao consultar a manutenção.
    calls = [];
    respond(springErro(409), springErro(500));
    const semConsulta = await alterarSelecaoAction(M, C(1), true);
    expect(semConsulta.message).toMatch(/conflito.*não foi feita/);

    // Desmarcar e editar não têm motivo próprio conhecido além do encerramento.
    calls = [];
    respond(springErro(409), ok(manutJ("EM_COTACAO")));
    const desmarcar = await alterarSelecaoAction(M, C(1), false);
    expect(desmarcar.message).toMatch(/conflito.*não foi feita/);
    expect(calls).toHaveLength(2);

    calls = [];
    respond(springErro(409), ok(manutJ("EM_ANDAMENTO")));
    const edicao = await salvarCotacaoAction(M, C(1), { fornecedorId: F(1), numeroOrcamento: "", dataCotacao: "2026-12-14", observacao: "" });
    expect(edicao.message).toMatch(/conflito.*não foi feita/);
  });

  it("409 ao excluir: último item só quando a cotação está selecionada com aquele único item", async () => {
    respond(springErro(409), ok(manutJ("EM_COTACAO")), ok(detalheJ(1, { total: "960.00", selecionada: true, itens: [TELHA] })));
    const r = await excluirItemAction(M, C(1), I(1));
    expect(calls[0]).toMatchObject({ method: "DELETE", url: `${BASE}/${C(1)}/itens/${I(1)}` });
    expect(r.message).toMatch(/último item de uma cotação selecionada/);

    calls = [];
    respond(springErro(409), ok(manutJ("EM_COTACAO")), ok(detalheJ(1, { total: "960.00", selecionada: false, itens: [TELHA] })));
    const naoSelecionada = await excluirItemAction(M, C(1), I(1));
    expect(naoSelecionada.message).toMatch(/conflito.*não foi feita/);
  });

  it("resposta de outra cotação é descartada como inválida", async () => {
    respond(ok(detalheJ(2, { total: "960.00", selecionada: true, itens: [TELHA] })));
    const r = await alterarSelecaoAction(M, C(1), true);
    expect(r).toMatchObject({ ok: false });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("excluir com sucesso volta ao detalhe com aviso", async () => {
    respond(ok(detalheJ(1, { total: "0.00", selecionada: false, itens: [] })));
    await expect(excluirItemAction(M, C(1), I(1))).rejects.toMatchObject({ url: `/manutencoes/${M}/cotacoes/${C(1)}?aviso=item-excluido` });
  });

  it("adicionar item envia decimais exatos e informa o total devolvido pela API", async () => {
    respond(ok(detalheJ(1, { total: "960.00", selecionada: false, itens: [TELHA] }), 201));
    const r = await salvarItemAction(M, C(1), null, { descricao: "Telha branca americana", marca: "", unidade: "UN", quantidade: "240", valorUnitario: "4,00" });
    expect(calls[0]).toMatchObject({ method: "POST", url: `${BASE}/${C(1)}/itens` });
    expect(calls[0].body).toContain('"quantidade":240.000,"valorUnitario":4.00');
    expect(r).toMatchObject({ ok: true });
    expect(r.message).toMatch(/Item adicionado.*960,00/);
  });

  it("400 da API vira erro por campo; nada é repetido", async () => {
    respond(ok(JSON.stringify({ status: 400, mensagem: "Dados inválidos", erros: [{ campo: "quantidade", mensagem: "deve ser maior que 0" }] }), 400));
    const r = await salvarItemAction(M, C(1), I(1), { descricao: "Telha", marca: "", unidade: "UN", quantidade: "1", valorUnitario: "1,00" });
    expect(r).toMatchObject({ ok: false, kind: "validation", fieldErrors: { quantidade: "deve ser maior que 0" } });
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe("PUT");
  });

  it("cadastrar cotação: POST e abre o detalhe; editar: PUT sem fornecedor", async () => {
    respond(ok(detalheJ(1, { total: "0.00", selecionada: false, itens: [] }), 201));
    const v = { fornecedorId: F(1), numeroOrcamento: "ORC-001", dataCotacao: "2026-12-14", observacao: "Orçamento fictício." };
    await expect(salvarCotacaoAction(M, null, v)).rejects.toMatchObject({ url: `/manutencoes/${M}/cotacoes/${C(1)}?aviso=cotacao-criada` });
    expect(JSON.parse(calls[0].body!)).toEqual(v);

    calls = [];
    respond(ok(detalheJ(1, { total: "0.00", selecionada: false, itens: [] })));
    await expect(salvarCotacaoAction(M, C(1), v)).rejects.toMatchObject({ url: `/manutencoes/${M}/cotacoes/${C(1)}?aviso=cotacao-editada` });
    expect(calls[0].method).toBe("PUT");
    expect(Object.keys(JSON.parse(calls[0].body!)).sort()).toEqual(["dataCotacao", "numeroOrcamento", "observacao"]);
  });

  it("401, 403, 404 e 500 viram mensagens próprias", async () => {
    const v = { fornecedorId: F(1), numeroOrcamento: "", dataCotacao: "2026-12-14", observacao: "" };
    respond(springErro(401));
    expect(await salvarCotacaoAction(M, null, v)).toMatchObject({ ok: false, kind: "unauthorized" });
    respond(springErro(403));
    expect((await salvarCotacaoAction(M, null, v)).message).toMatch(/não tem acesso a esta família/);
    respond(springErro(404));
    expect((await salvarCotacaoAction(M, null, v)).message).toMatch(/Fornecedor ou manutenção não encontrados/);
    respond(springErro(500));
    expect(await alterarSelecaoAction(M, C(1), true)).toMatchObject({ ok: false, kind: "server" });
  });

  it("ids inválidos não chamam a API", async () => {
    respond();
    expect(await alterarSelecaoAction("../x", C(1), true)).toMatchObject({ ok: false, kind: "unavailable" });
    expect(await excluirItemAction(M, C(1), "1 OR 1=1")).toMatchObject({ ok: false, kind: "unavailable" });
    expect(calls).toHaveLength(0);
  });
});

describe("componentes", () => {
  it("seleção independente: marcar uma cotação não mexe nas outras", async () => {
    const user = userEvent.setup();
    const alterar = vi.fn().mockResolvedValue({ ok: true, message: "Cotação marcada como selecionada. As outras seleções foram mantidas.", data: undefined });
    render(
      <>
        <SelecaoToggle manutencaoId={M} cotacaoId={C(1)} fornecedor="Madeireira" selecionada alterar={alterar} />
        <SelecaoToggle manutencaoId={M} cotacaoId={C(2)} fornecedor="Pedreiro" selecionada={false} alterar={alterar} />
      </>,
    );
    expect(screen.getByRole("button", { name: "Desmarcar a cotação de Madeireira" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Selecionar a cotação de Pedreiro" }));
    expect(alterar).toHaveBeenCalledTimes(1);
    expect(alterar).toHaveBeenCalledWith(M, C(2), true);
    expect(await screen.findByText(/outras seleções foram mantidas/)).toBeInTheDocument();
  });

  it("cotação sem itens não pode ser selecionada", () => {
    render(<SelecaoToggle manutencaoId={M} cotacaoId={C(1)} fornecedor="Madeireira" selecionada={false} semItens alterar={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Selecionar a cotação de Madeireira" })).toBeDisabled();
    expect(screen.getByText(/Adicione ao menos um item/)).toBeInTheDocument();
  });

  it("manutenção finalizada: itens somente leitura", () => {
    render(<CotacaoItensTabela c={detalhe({ total: "960.00", selecionada: true, itens: [TELHA] })} editavel={false} />);
    expect(screen.queryByRole("button", { name: /Adicionar item/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Editar/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Excluir/ })).toBeNull();
    expect(screen.getAllByText("R$ 960,00").length).toBeGreaterThan(0);
  });

  it("último item de cotação selecionada: exclusão bloqueada com explicação", () => {
    render(<CotacaoItensTabela c={detalhe({ total: "960.00", selecionada: true, itens: [TELHA] })} editavel />);
    for (const b of screen.getAllByRole("button", { name: "Excluir o item Telha branca americana" })) expect(b).toBeDisabled();
    expect(screen.getAllByText(/Desmarque a cotação para excluí-lo/).length).toBeGreaterThan(0);
  });

  it("excluir item pede confirmação e mostra a recusa da API", async () => {
    const user = userEvent.setup();
    const excluir = vi.fn().mockResolvedValue({ ok: false, kind: "conflict", message: "Não foi possível excluir (fictício).", fieldErrors: {} });
    render(<ExcluirItem manutencaoId={M} cotacaoId={C(1)} itemId={I(1)} descricao="Telha" bloqueado={false} excluir={excluir} />);
    await user.click(screen.getByRole("button", { name: "Excluir o item Telha" }));
    expect(excluir).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Excluir item" }));
    expect(excluir).toHaveBeenCalledWith(M, C(1), I(1));
    expect(await screen.findByText("Não foi possível excluir (fictício).")).toBeInTheDocument();
  });

  it("item: prévia do subtotal e dados mantidos após erro", async () => {
    const user = userEvent.setup();
    const salvar = vi.fn().mockResolvedValue({ ok: false, kind: "server", message: "A API está indisponível no momento.", fieldErrors: {} });
    render(<ItemDialog manutencaoId={M} cotacaoId={C(1)} item={null} salvar={salvar} />);
    await user.click(screen.getByRole("button", { name: "Adicionar item" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Descrição/), "Telha branca americana");
    await user.type(within(dialog).getByLabelText(/Quantidade/), "240");
    await user.type(within(dialog).getByLabelText(/Valor unitário/), "4,00");
    expect(within(dialog).getByText("R$ 960,00")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Adicionar item" }));
    expect(salvar).toHaveBeenCalledWith(M, C(1), null, expect.objectContaining({ quantidade: "240", valorUnitario: "4,00", unidade: "UN" }));
    expect(await within(dialog).findByText("A API está indisponível no momento.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Descrição/)).toHaveValue("Telha branca americana");
  });

  it("nova cotação: cadastra fornecedor na hora e já o escolhe", async () => {
    const user = userEvent.setup();
    const cadastrar = vi.fn().mockResolvedValue({ ok: true, message: 'Fornecedor "Madeireira fictícia" cadastrado e escolhido.', data: { id: F(9), nome: "Madeireira fictícia" } });
    const salvar = vi.fn().mockResolvedValue({ ok: false, kind: "server", message: "Falha simulada.", fieldErrors: {} });
    render(
      <CotacaoForm
        manutencaoId={M}
        cotacaoId={null}
        inicial={valoresIniciaisCotacao(null, "2026-12-14")}
        fornecedores={[]}
        salvar={salvar}
        cadastrarFornecedor={cadastrar}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Novo fornecedor" }));
    await user.type(within(screen.getByRole("dialog")).getByLabelText(/Nome/), "Madeireira fictícia");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cadastrar fornecedor" }));
    await waitFor(() => expect(screen.getByLabelText(/Fornecedor/, { selector: "select" })).toHaveValue(F(9)));
    await user.click(screen.getByRole("button", { name: "Cadastrar cotação" }));
    expect(salvar).toHaveBeenCalledWith(M, null, expect.objectContaining({ fornecedorId: F(9), dataCotacao: "2026-12-14" }));
  });

  it("comparação: marcas diferentes aparecem lado a lado sem diferença de valor", () => {
    const a = detalhe({ nome: "Loja A", total: "389.90", selecionada: false, itens: [itemJ(1, "Tinta acrílica fosca 18L", "UN", "1", "389.90", "389.90", "Marca A")] }, 1);
    const b = detalhe({ nome: "Loja B", total: "412.00", selecionada: false, itens: [itemJ(2, "Tinta acrílica fosca 18L", "UN", "1", "412.00", "412.00", "Marca B")] }, 2);
    render(<ComparacaoCotacoes cotacoes={[a, b]} />);
    expect(screen.queryByText("Menor valor unitário")).toBeNull();
    expect(screen.queryByText(/por unidade em relação ao menor/)).toBeNull();
    expect(screen.getByText(/marcas diferentes, sem comparação de valor/)).toBeInTheDocument();
  });

  it("comparação destaca diferença só em itens idênticos e não elege melhor proposta", () => {
    const a = detalhe({ nome: "Loja A", total: "2339.40", selecionada: true, itens: [itemJ(1, "Tinta acrílica fosca 18L", "UN", "6", "389.90", "2339.40")] }, 1);
    const b = detalhe({ nome: "Loja B", total: "2472.00", selecionada: false, itens: [itemJ(2, "Tinta acrílica fosca 18L", "UN", "6", "412.00", "2472.00")] }, 2);
    render(<ComparacaoCotacoes cotacoes={[a, b]} />);
    expect(screen.getAllByText("Menor valor unitário")).toHaveLength(1);
    expect(screen.getByText("+R$ 22,10 por unidade em relação ao menor")).toBeInTheDocument();
    expect(screen.queryByText(/^(melhor proposta|mais barata|recomendada)$/i)).toBeNull();
    expect(screen.getByText(/não aponta uma melhor proposta/)).toBeInTheDocument();
  });
});
