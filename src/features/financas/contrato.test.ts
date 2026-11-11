import { describe, expect, it } from "vitest";

import { centsToDecimalString } from "@/lib/money";
import {
  CATEGORIAS_JSON,
  CONTAS_JSON,
  FAMILIA_FICTICIA,
  IMOVEIS_JSON,
  LANC_CANCELADO,
  LANC_PREVISTO,
  LANCAMENTOS_JSON,
  OUTRO_MEMBRO,
  USUARIO_ATUAL,
  json,
} from "@/test/fixtures/financas";

import {
  aplicarFiltrosLocais,
  estaVencido,
  filtrosParaQuery,
  lerFiltros,
  rotuloMembro,
  statusPermitidos,
  valoresIniciais,
} from "./lancamentos";
import { parseCategorias, parseContas, parseImoveisResumo, parseLancamento, parseLancamentos } from "./parse";
import {
  categoriaCriarSchema,
  contaCriarPayload,
  contaCriarSchema,
  lancamentoPayload,
  lancamentoSchema,
  type LancamentoFormValues,
} from "./schemas";

const OUTRA_FAMILIA = "99999999-9999-4999-8999-999999999999";

describe("mapeamento dos DTOs", () => {
  it("categorias", () => {
    const cats = parseCategorias(json(CATEGORIAS_JSON))!;
    expect(cats).toHaveLength(3);
    expect(cats[0]).toEqual({ id: expect.any(String), nome: "Energia elétrica", tipo: "DESPESA", ativa: true });
  });

  it("contas com saldo inicial exato (inclusive negativo)", () => {
    const contas = parseContas(json(CONTAS_JSON))!;
    const conjunta = contas.find((c) => c.nome === "Conta conjunta")!;
    expect(conjunta.saldoInicial).toBe(BigInt(-15075));
    expect(conjunta.dataSaldoInicial).toBe("2026-10-01");
    expect(conjunta.tipo).toBe("CORRENTE");
  });

  it("lançamentos com datas civis, instantes, imóvel Long e valores em centavos", () => {
    const lista = parseLancamentos(json(LANCAMENTOS_JSON), FAMILIA_FICTICIA)!;
    expect(lista).toHaveLength(3);
    const luz = lista[0];
    expect(luz).toMatchObject({
      descricao: "Conta de luz",
      valor: BigInt(18990),
      competencia: "2026-11-01",
      vencimento: "2026-11-05",
      efetivadoEm: null,
      imovelId: 7,
      status: "PREVISTO",
      criadoEm: "2026-11-01T13:05:00.123456Z",
    });
    expect(lista[1].autorUsuarioId).toBe(OUTRO_MEMBRO);
  });

  it("recusa respostas fora do contrato", () => {
    expect(parseCategorias(json('[{"id":"x","nome":"A","tipo":"RECEITA","ativa":true}]'))).toBeNull();
    expect(parseCategorias(json(CATEGORIAS_JSON.replace('"DESPESA"', '"TRANSFERENCIA"')))).toBeNull();
    expect(parseContas(json('{"erro":true}'))).toBeNull();
    expect(parseLancamentos(json(LANCAMENTOS_JSON.replace("189.90", '"abc"')), FAMILIA_FICTICIA)).toBeNull();
  });

  it("não aceita lançamentos de outra família", () => {
    expect(parseLancamentos(json(LANCAMENTOS_JSON), OUTRA_FAMILIA)).toBeNull();
    const um = json(LANCAMENTOS_JSON);
    expect(parseLancamento(Array.isArray(um) ? um[0] : undefined, OUTRA_FAMILIA)).toBeNull();
  });

  it("imóveis autorizados resumidos", () => {
    expect(parseImoveisResumo(json(IMOVEIS_JSON))).toEqual([
      { id: 7, descricao: "Apartamento fictício" },
      { id: 9, descricao: "Terreno fictício" },
    ]);
  });
});

describe("schemas compartilhados", () => {
  it("categoria: nome obrigatório, aparado e com até 100 caracteres", () => {
    expect(categoriaCriarSchema.parse({ nome: "  Mercado  ", tipo: "DESPESA" })).toEqual({ nome: "Mercado", tipo: "DESPESA" });
    expect(categoriaCriarSchema.safeParse({ nome: "   ", tipo: "DESPESA" }).success).toBe(false);
    expect(categoriaCriarSchema.safeParse({ nome: "x".repeat(101), tipo: "DESPESA" }).success).toBe(false);
    expect(categoriaCriarSchema.safeParse({ nome: "A", tipo: "TRANSFERENCIA" }).success).toBe(false);
  });

  it("conta: saldo vazio é omitido, data vazia vira hoje (Brasília) e o saldo vira decimal exato", () => {
    const vazia = contaCriarSchema.parse({ nome: "Carteira", tipo: "CARTEIRA", saldoInicial: "", dataSaldoInicial: "" });
    expect(JSON.stringify(contaCriarPayload(vazia, "2026-11-10"))).toBe('{"nome":"Carteira","tipo":"CARTEIRA","dataSaldoInicial":"2026-11-10"}');

    const completa = contaCriarSchema.parse({ nome: "Conjunta", tipo: "CORRENTE", saldoInicial: "-1.234,50", dataSaldoInicial: "2026-10-01" });
    expect(JSON.stringify(contaCriarPayload(completa, "2026-11-10"))).toBe(
      '{"nome":"Conjunta","tipo":"CORRENTE","saldoInicial":-1234.50,"dataSaldoInicial":"2026-10-01"}',
    );
  });

  it("conta: rejeita saldo inválido, acima do limite e data inválida", () => {
    const base = { nome: "C", tipo: "CORRENTE", dataSaldoInicial: "" };
    expect(contaCriarSchema.safeParse({ ...base, saldoInicial: "12.34" }).success).toBe(false);
    expect(contaCriarSchema.safeParse({ ...base, saldoInicial: "1000000000000,00" }).success).toBe(false);
    expect(contaCriarSchema.safeParse({ ...base, saldoInicial: "", dataSaldoInicial: "2026-02-30" }).success).toBe(false);
  });

  const lancamento: LancamentoFormValues = {
    tipo: "DESPESA",
    descricao: " Conta de luz ",
    valor: "1.189,90",
    contaId: "d0000000-0000-4000-8000-000000000001",
    categoriaId: "c0000000-0000-4000-8000-000000000003",
    competencia: "2026-11",
    vencimento: "2026-11-05",
    status: "PREVISTO",
    efetivadoEm: "",
    imovelId: "7",
    observacao: "",
  };

  it("lançamento: competência no 1º dia do mês e payload exato do DTO", () => {
    const out = lancamentoSchema.parse(lancamento);
    expect(out.competencia).toBe("2026-11-01");
    expect(centsToDecimalString(out.valor)).toBe("1189.90");
    expect(JSON.parse(JSON.stringify(lancamentoPayload(out)))).toEqual({
      contaId: lancamento.contaId,
      categoriaId: lancamento.categoriaId,
      tipo: "DESPESA",
      descricao: "Conta de luz",
      valor: 1189.9,
      competencia: "2026-11-01",
      vencimento: "2026-11-05",
      status: "PREVISTO",
      efetivadoEm: null,
      imovelId: 7,
      observacao: null,
    });
    expect(JSON.stringify(lancamentoPayload(out))).toContain('"valor":1189.90');
  });

  it("lançamento: valor mínimo de R$ 0,01 e campos obrigatórios", () => {
    const r = lancamentoSchema.safeParse({ ...lancamento, valor: "0,00", contaId: "", vencimento: "" });
    expect(r.success).toBe(false);
    const campos = r.success ? [] : r.error.issues.map((i) => i.path.join("."));
    expect(campos).toEqual(expect.arrayContaining(["valor", "contaId", "vencimento"]));
  });

  it("lançamento: efetivadoEm obrigatório só para EFETIVADO", () => {
    expect(lancamentoSchema.safeParse({ ...lancamento, status: "EFETIVADO" }).success).toBe(false);
    expect(lancamentoSchema.safeParse({ ...lancamento, status: "EFETIVADO", efetivadoEm: "2026-11-05" }).success).toBe(true);
    expect(lancamentoSchema.safeParse({ ...lancamento, status: "PREVISTO", efetivadoEm: "2026-11-05" }).success).toBe(false);
    expect(lancamentoSchema.safeParse({ ...lancamento, status: "CANCELADO", efetivadoEm: "2026-11-05" }).success).toBe(false);
  });
});

describe("apresentação de lançamentos", () => {
  const lista = parseLancamentos(json(LANCAMENTOS_JSON), FAMILIA_FICTICIA)!;

  it("identifica você e outro membro sem inventar nomes", () => {
    expect(rotuloMembro(USUARIO_ATUAL, USUARIO_ATUAL)).toBe("Você");
    expect(rotuloMembro(OUTRO_MEMBRO, USUARIO_ATUAL)).toBe("Outro membro da família");
  });

  it("marca como vencido apenas previsto com vencimento anterior a hoje", () => {
    expect(estaVencido(lista[0], "2026-11-06")).toBe(true);
    expect(estaVencido(lista[0], "2026-11-05")).toBe(false);
    expect(estaVencido(lista[1], "2026-12-01")).toBe(false);
  });

  it("lê filtros da URL e separa filtros de servidor e locais", () => {
    const f = lerFiltros({ mes: "2026-10", imovel: "7", tipo: "RECEITA", status: "XPTO" }, "2026-11");
    expect(f).toEqual({ mes: "2026-10", imovelId: 7, tipo: "RECEITA", status: null, contaId: null, categoriaId: null });
    expect(lerFiltros({ mes: "todas" }, "2026-11").mes).toBeNull();
    expect(lerFiltros({ mes: "../../x", imovel: "0" }, "2026-11")).toMatchObject({ mes: "2026-11", imovelId: null });
    expect(filtrosParaQuery(f)).toBe("mes=2026-10&imovel=7&tipo=RECEITA");
    expect(aplicarFiltrosLocais(lista, { tipo: "DESPESA", status: "PREVISTO" }).map((l) => l.id)).toEqual([LANC_PREVISTO]);
  });

  it("prepara o formulário de edição sem perder precisão", () => {
    const v = valoresIniciais(lista[0], "2026-11");
    expect(v).toMatchObject({ valor: "189,90", competencia: "2026-11", imovelId: "7", efetivadoEm: "", observacao: "" });
  });

  it("cancelado não muda de situação (nem reativação, nem efetivação)", () => {
    const cancelado = lista.find((l) => l.id === LANC_CANCELADO)!;
    expect(statusPermitidos(cancelado.status)).toEqual(["CANCELADO"]);
    expect(statusPermitidos(null)).toEqual(["PREVISTO", "EFETIVADO", "CANCELADO"]);
  });
});
