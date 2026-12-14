import { estaEncerrada } from "@/features/manutencoes/regras";
import type { StatusManutencao } from "@/features/manutencoes/types";
import type { Cents } from "@/lib/money";

import type { Cotacao, CotacaoItem, CotacaoResumo } from "./types";

/**
 * Regras do módulo de cotações, espelhando o CotacaoService (main 6585d02).
 * O backend continua sendo a autoridade: estas funções só evitam ações que
 * ele recusaria e explicam o motivo.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ZERO = BigInt(0);

/** Manutenção CONCLUIDA ou CANCELADA: cotações somente leitura (a API responde 409). */
export const cotacoesEditaveis = (status: StatusManutencao) => !estaEncerrada(status);

/** Cotação sem itens não pode ser selecionada (409). */
export const podeSelecionar = (c: Pick<Cotacao, "itens">) => c.itens.length > 0;

/** O último item de uma cotação selecionada não pode ser excluído (409). */
export const podeExcluirItem = (c: Pick<Cotacao, "itens" | "selecionada">) => !(c.selecionada && c.itens.length <= 1);

export type ResumoCotacoes = {
  total: number;
  selecionadas: number;
  totalSelecionado: Cents;
  /** Valor estimado da manutenção, quando houver. Não é despesa realizada. */
  estimado: Cents | null;
  /** estimado − total selecionado (negativo = acima da estimativa). */
  diferenca: Cents | null;
};

/** Indicadores sobre a lista devolvida pela API (seleção múltipla: soma todas as selecionadas). */
export function resumirCotacoes(lista: CotacaoResumo[], estimado: Cents | null): ResumoCotacoes {
  const sel = lista.filter((c) => c.selecionada);
  const totalSelecionado = sel.reduce((s, c) => s + c.valorTotal, ZERO);
  return {
    total: lista.length,
    selecionadas: sel.length,
    totalSelecionado,
    estimado,
    diferenca: estimado === null ? null : estimado - totalSelecionado,
  };
}

// ---------- filtros e ordenação (na página, sobre a lista completa) ----------

export const SITUACOES_FILTRO = ["todas", "selecionadas", "nao-selecionadas"] as const;
export type SituacaoFiltro = (typeof SITUACOES_FILTRO)[number];
export const ROTULO_SITUACAO_FILTRO: Record<SituacaoFiltro, string> = {
  todas: "Todas",
  selecionadas: "Selecionadas",
  "nao-selecionadas": "Não selecionadas",
};

export const ORDENACOES_COTACAO = ["data", "data-antiga", "fornecedor", "valor-maior", "valor-menor"] as const;
export type OrdenacaoCotacao = (typeof ORDENACOES_COTACAO)[number];
export const ROTULO_ORDENACAO_COTACAO: Record<OrdenacaoCotacao, string> = {
  data: "Data (mais recente)",
  "data-antiga": "Data (mais antiga)",
  fornecedor: "Fornecedor (A–Z)",
  "valor-maior": "Valor (maior primeiro)",
  "valor-menor": "Valor (menor primeiro)",
};

export type FiltrosCotacao = { fornecedor: string; situacao: SituacaoFiltro; ordem: OrdenacaoCotacao };

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const deLista = <T extends string>(v: string, lista: readonly T[]): T | null => ((lista as readonly string[]).includes(v) ? (v as T) : null);

export function lerFiltrosCotacao(p: Params): FiltrosCotacao {
  const f = one(p.fornecedor);
  return {
    fornecedor: UUID_RE.test(f) ? f.toLowerCase() : "",
    situacao: deLista(one(p.situacao), SITUACOES_FILTRO) ?? "todas",
    ordem: deLista(one(p.ordem), ORDENACOES_COTACAO) ?? "data",
  };
}

export const temFiltroCotacao = (f: FiltrosCotacao) => Boolean(f.fornecedor || f.situacao !== "todas");

export function filtrosCotacaoParaQuery(f: FiltrosCotacao): string {
  const q = new URLSearchParams();
  if (f.fornecedor) q.set("fornecedor", f.fornecedor);
  if (f.situacao !== "todas") q.set("situacao", f.situacao);
  if (f.ordem !== "data") q.set("ordem", f.ordem);
  return q.toString();
}

const nome = (c: CotacaoResumo) => c.nomeFornecedor ?? "";
const porValor = (a: CotacaoResumo, b: CotacaoResumo) => (a.valorTotal === b.valorTotal ? 0 : a.valorTotal < b.valorTotal ? -1 : 1);

export function ordenarCotacoes(lista: CotacaoResumo[], ordem: OrdenacaoCotacao): CotacaoResumo[] {
  const copia = [...lista];
  switch (ordem) {
    case "data-antiga":
      return copia.sort((a, b) => a.dataCotacao.localeCompare(b.dataCotacao));
    case "fornecedor":
      return copia.sort((a, b) => nome(a).localeCompare(nome(b), "pt-BR"));
    case "valor-maior":
      return copia.sort((a, b) => porValor(b, a));
    case "valor-menor":
      return copia.sort(porValor);
    default:
      // Estável; a API já devolve por dataCotacao desc.
      return copia.sort((a, b) => b.dataCotacao.localeCompare(a.dataCotacao));
  }
}

export function aplicarFiltrosCotacao(lista: CotacaoResumo[], f: FiltrosCotacao): CotacaoResumo[] {
  const filtrada = lista.filter(
    (c) =>
      (!f.fornecedor || c.fornecedorId === f.fornecedor) &&
      (f.situacao === "todas" || (f.situacao === "selecionadas") === c.selecionada),
  );
  return ordenarCotacoes(filtrada, f.ordem);
}

/** Fornecedores presentes na lista (para o filtro), por nome. */
export function fornecedoresDaLista(lista: CotacaoResumo[]): { id: string; nome: string }[] {
  const mapa = new Map<string, string>();
  for (const c of lista) if (!mapa.has(c.fornecedorId)) mapa.set(c.fornecedorId, c.nomeFornecedor ?? "Fornecedor sem nome");
  return [...mapa].map(([id, n]) => ({ id, nome: n })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** A API não define a ordem dos itens; ordenar por descrição evita que eles mudem de lugar após uma edição. */
export function itensOrdenados(itens: CotacaoItem[]): CotacaoItem[] {
  return [...itens].sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR") || a.id.localeCompare(b.id));
}

// ---------- comparação ----------

export const MAX_COMPARACAO = 4;

/** Ids de cotação vindos da URL (?c=…&c=… ou "a,b"): só UUIDs, sem repetição, no máximo 4. */
export function lerIdsComparacao(raw: string | string[] | undefined): string[] {
  const valores = (Array.isArray(raw) ? raw : raw ? [raw] : []).flatMap((v) => v.split(","));
  const ids: string[] = [];
  for (const v of valores) {
    const id = v.trim().toLowerCase();
    if (UUID_RE.test(id) && !ids.includes(id)) ids.push(id);
  }
  return ids.slice(0, MAX_COMPARACAO);
}

const normalizar = (t: string) => t.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");

/**
 * Chave da linha de comparação: descrição e unidade idênticas, ignorando
 * apenas maiúsculas/minúsculas e espaços repetidos. Nomes parecidos NÃO são
 * considerados equivalentes (sem heurística nem IA).
 */
export const chaveComparacao = (i: Pick<CotacaoItem, "descricao" | "unidade">) => `${normalizar(i.descricao)}\u0000${normalizar(i.unidade)}`;

/**
 * Marca normalizada do mesmo jeito. Item sem marca fica com "" e só é
 * comparado com outro item também sem marca: "sem marca" não equivale a
 * nenhuma marca informada.
 */
export const marcaComparacao = (i: Pick<CotacaoItem, "marca">) => normalizar(i.marca ?? "");

export type CelulaComparacao = {
  itens: CotacaoItem[];
  /**
   * Diferença do valor unitário para o menor entre as propostas com a MESMA
   * marca nesta linha (0 = menor). `null` quando não há com quem comparar.
   */
  diferencaUnitario: Cents | null;
};

/** Por que a linha não tem diferença de valor (para explicar na tela). */
export type MotivoSemComparacao = "uma-proposta" | "itens-repetidos" | "marcas-diferentes";

export type LinhaComparacao = {
  chave: string;
  descricao: string;
  unidade: string;
  /** Uma célula por cotação, na ordem recebida. */
  celulas: CelulaComparacao[];
  /** Pelo menos 2 propostas com exatamente 1 item desta descrição e unidade, e da mesma marca. */
  comparavel: boolean;
  /** Preenchido quando `comparavel` é falso. */
  motivo: MotivoSemComparacao | null;
};

export function montarComparacao(cotacoes: Pick<Cotacao, "itens">[]): LinhaComparacao[] {
  const linhas = new Map<string, LinhaComparacao>();
  cotacoes.forEach((c, indice) => {
    for (const i of itensOrdenados(c.itens)) {
      const chave = chaveComparacao(i);
      let linha = linhas.get(chave);
      if (!linha) {
        linha = {
          chave,
          descricao: i.descricao.trim(),
          unidade: i.unidade.trim(),
          celulas: cotacoes.map(() => ({ itens: [], diferencaUnitario: null })),
          comparavel: false,
          motivo: null,
        };
        linhas.set(chave, linha);
      }
      linha.celulas[indice].itens.push(i);
    }
  });
  for (const linha of linhas.values()) {
    const comItens = linha.celulas.filter((c) => c.itens.length > 0);
    if (comItens.length < 2) {
      linha.motivo = "uma-proposta";
      continue;
    }
    if (comItens.some((c) => c.itens.length > 1)) {
      linha.motivo = "itens-repetidos";
      continue;
    }
    // Agrupa por marca: só propostas com a mesma marca (ou ambas sem marca) são comparadas.
    const porMarca = new Map<string, CelulaComparacao[]>();
    for (const c of comItens) {
      const m = marcaComparacao(c.itens[0]);
      porMarca.set(m, [...(porMarca.get(m) ?? []), c]);
    }
    for (const grupo of porMarca.values()) {
      if (grupo.length < 2) continue;
      const menor = grupo.reduce((m, c) => (c.itens[0].valorUnitario < m ? c.itens[0].valorUnitario : m), grupo[0].itens[0].valorUnitario);
      for (const c of grupo) c.diferencaUnitario = c.itens[0].valorUnitario - menor;
      linha.comparavel = true;
    }
    if (!linha.comparavel) linha.motivo = "marcas-diferentes";
  }
  // Comparáveis primeiro; depois por descrição.
  return [...linhas.values()].sort((a, b) => Number(b.comparavel) - Number(a.comparavel) || a.descricao.localeCompare(b.descricao, "pt-BR"));
}
