import { estaVencido } from "@/features/financas/lancamentos";
import type { Lancamento, TipoCategoria } from "@/features/financas/types";
import type { Cents } from "@/lib/money";

/**
 * Agenda de pagamentos montada sobre a lista de lançamentos devolvida pela
 * API (até 500 por consulta). Não há endpoint próprio de pagamentos: tudo
 * aqui é calculado no frontend sobre os registros carregados.
 */

export const SITUACOES_AGENDA = ["pendentes", "vencidos", "efetivados"] as const;
export type SituacaoAgenda = (typeof SITUACOES_AGENDA)[number];

export const ROTULO_SITUACAO_AGENDA: Record<SituacaoAgenda, string> = {
  pendentes: "A vencer e vencidos",
  vencidos: "Somente vencidos",
  efetivados: "Histórico de efetivados",
};

export function lerSituacao(raw: string | string[] | undefined): SituacaoAgenda {
  return typeof raw === "string" && (SITUACOES_AGENDA as readonly string[]).includes(raw) ? (raw as SituacaoAgenda) : "pendentes";
}

type Totais = Record<TipoCategoria, { quantidade: number; valor: Cents }>;
const zero = (): Totais => ({ RECEITA: { quantidade: 0, valor: BigInt(0) }, DESPESA: { quantidade: 0, valor: BigInt(0) } });

function somar(lista: Lancamento[]): Totais {
  const t = zero();
  for (const l of lista) {
    t[l.tipo].quantidade += 1;
    t[l.tipo].valor += l.valor;
  }
  return t;
}

/** Vencimento crescente; sem vencimento vai para o fim. */
const porVencimento = (a: Lancamento, b: Lancamento) =>
  (a.vencimento ?? "9999-12-31").localeCompare(b.vencimento ?? "9999-12-31") || a.descricao.localeCompare(b.descricao, "pt-BR");

/** Efetivação mais recente primeiro. */
const porEfetivacao = (a: Lancamento, b: Lancamento) => (b.efetivadoEm ?? "").localeCompare(a.efetivadoEm ?? "");

export type Agenda = {
  vencidos: Lancamento[];
  aVencer: Lancamento[];
  efetivados: Lancamento[];
  totais: { vencidos: Totais; aVencer: Totais; efetivados: Totais };
};

export function montarAgenda(lista: Lancamento[], hoje: string): Agenda {
  const previstos = lista.filter((l) => l.status === "PREVISTO");
  const vencidos = previstos.filter((l) => estaVencido(l, hoje)).sort(porVencimento);
  const aVencer = previstos.filter((l) => !estaVencido(l, hoje)).sort(porVencimento);
  const efetivados = lista.filter((l) => l.status === "EFETIVADO").sort(porEfetivacao);
  return { vencidos, aVencer, efetivados, totais: { vencidos: somar(vencidos), aVencer: somar(aVencer), efetivados: somar(efetivados) } };
}

/** Dias corridos entre duas datas civis (AAAA-MM-DD), sem fuso horário. */
export function diasEntre(de: string, ate: string): number {
  const ms = Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10)) - Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10));
  return Math.round(ms / 86_400_000);
}
