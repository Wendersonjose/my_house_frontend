import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle, CalendarCheck2, CalendarClock, Inbox } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { formatCompetencia, formatCompetenciaCurta, type Competencia } from "@/lib/dates";
import { formatBRL, subtractCents, type Cents } from "@/lib/money";

import type { ResumoCompetencia } from "../types";
import { MetricCard } from "./metric-card";

function Valor({ value }: { value: Cents | null }) {
  return value === null ? (
    <span className="text-muted-foreground">
      <span aria-hidden="true">—</span>
      <span className="sr-only">não informado</span>
    </span>
  ) : (
    <>{formatBRL(value)}</>
  );
}

function Diferenca({ receitas, despesas }: { receitas: Cents | null; despesas: Cents | null }) {
  if (receitas === null || despesas === null) {
    return <span className="text-muted-foreground">Não calculado</span>;
  }
  return <>{formatBRL(subtractCents(receitas, despesas))}</>;
}

export function ResumoMetricas({ resumo }: { resumo: ResumoCompetencia }) {
  const titulo = formatCompetencia(resumo.competencia);
  return (
    <section aria-labelledby="metricas-titulo" className="grid gap-4">
      <h2 id="metricas-titulo" className="sr-only">
        Métricas da competência {titulo}
      </h2>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Receitas efetivadas"
          description="recebidas"
          value={resumo.receitasEfetivadas}
          icon={ArrowUpCircle}
          tone="income"
          status="efetivado"
        />
        <MetricCard
          label="Despesas efetivadas"
          description="pagas"
          value={resumo.despesasEfetivadas}
          icon={ArrowDownCircle}
          tone="expense"
          status="efetivado"
        />
        <MetricCard
          label="Receitas previstas"
          description="a receber"
          value={resumo.receitasPrevistas}
          icon={CalendarClock}
          tone="income"
          status="previsto"
        />
        <MetricCard
          label="Despesas previstas"
          description="a pagar"
          value={resumo.despesasPrevistas}
          icon={CalendarCheck2}
          tone="expense"
          status="previsto"
        />
      </dl>

      <div data-slot="card" className="rounded-xl border bg-card p-4 text-sm sm:p-5">
        <h3 className="font-medium">Diferença da competência</h3>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="flex items-baseline justify-between gap-4 rounded-lg bg-muted/60 px-3 py-2">
            <dt className="text-muted-foreground">Efetivado (receitas − despesas)</dt>
            <dd className="tabular font-semibold">
              <Diferenca receitas={resumo.receitasEfetivadas} despesas={resumo.despesasEfetivadas} />
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 rounded-lg bg-muted/60 px-3 py-2">
            <dt className="text-muted-foreground">Previsto em aberto (receitas − despesas)</dt>
            <dd className="tabular font-semibold">
              <Diferenca receitas={resumo.receitasPrevistas} despesas={resumo.despesasPrevistas} />
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          Considera apenas lançamentos com competência em {titulo}. Não representa saldo bancário: vencimentos e
          pagamentos podem ocorrer em outros meses, e lançamentos cancelados não entram no resumo.
        </p>
      </div>
    </section>
  );
}

export function ResumoMesVazio({
  competencia,
  temHistorico,
}: {
  competencia: Competencia;
  temHistorico: boolean;
}) {
  return (
    <StatusPanel icon={Inbox} title={`Sem movimentações em ${formatCompetencia(competencia)}`} role="status">
      <p>
        Nenhum lançamento previsto ou efetivado tem competência neste mês. Os valores não aparecem como zero
        porque a API não devolveu dados para esta competência.
      </p>
      {temHistorico ? <p>Escolha outra competência no seletor ou no histórico abaixo.</p> : null}
    </StatusPanel>
  );
}

export function ResumoHistorico({
  resumos,
  selecionada,
  limite = 12,
}: {
  resumos: ResumoCompetencia[];
  selecionada: Competencia;
  limite?: number;
}) {
  if (resumos.length === 0) return null;
  const linhas = [...resumos]
    .sort((a, b) => (a.competencia < b.competencia ? 1 : a.competencia > b.competencia ? -1 : 0))
    .slice(0, limite);
  return (
    <section aria-labelledby="historico-titulo" className="grid gap-3">
      <h2 id="historico-titulo" className="text-base font-semibold">
        Histórico por competência
      </h2>
      {/* Celular e tablet: cartões por competência (todos os valores visíveis, sem rolagem lateral). */}
      <ul data-slot="card" className="divide-y rounded-xl border bg-card lg:hidden">
        {linhas.map((r) => {
          const atual = r.competencia === selecionada;
          return (
            <li key={r.competencia} className={atual ? "grid gap-2 bg-accent/50 px-4 py-3" : "grid gap-2 px-4 py-3"}>
              <Link
                href={`/painel?competencia=${r.competencia}`}
                aria-current={atual ? "page" : undefined}
                className="text-sm font-medium underline-offset-4 hover:underline"
              >
                {formatCompetencia(r.competencia)}
              </Link>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                {(
                  [
                    ["Receitas efetivadas", r.receitasEfetivadas],
                    ["Despesas efetivadas", r.despesasEfetivadas],
                    ["Receitas previstas", r.receitasPrevistas],
                    ["Despesas previstas", r.despesasPrevistas],
                  ] as const
                ).map(([rotulo, valor]) => (
                  <div key={rotulo} className="grid min-w-0">
                    <dt className="text-muted-foreground">{rotulo}</dt>
                    <dd className="tabular text-sm font-medium">
                      <Valor value={valor} />
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
      <div data-slot="card" className="hidden overflow-x-auto rounded-xl border bg-card lg:block">
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">
            Receitas e despesas efetivadas e previstas das últimas {linhas.length} competências com lançamentos
          </caption>
          <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Competência
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                Receitas efetivadas
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                Despesas efetivadas
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                Receitas previstas
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                Despesas previstas
              </th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((r) => {
              const atual = r.competencia === selecionada;
              return (
                <tr key={r.competencia} className={atual ? "border-t bg-accent/50 first:border-t-0" : "border-t first:border-t-0"}>
                  <th scope="row" className="px-4 py-2.5 text-left font-medium">
                    <Link
                      href={`/painel?competencia=${r.competencia}`}
                      aria-current={atual ? "page" : undefined}
                      className="rounded underline-offset-4 hover:underline"
                    >
                      <span aria-hidden="true">{formatCompetenciaCurta(r.competencia)}</span>
                      <span className="sr-only">{formatCompetencia(r.competencia)}</span>
                    </Link>
                  </th>
                  <td className="tabular px-4 py-2.5 text-right">
                    <Valor value={r.receitasEfetivadas} />
                  </td>
                  <td className="tabular px-4 py-2.5 text-right">
                    <Valor value={r.despesasEfetivadas} />
                  </td>
                  <td className="tabular px-4 py-2.5 text-right">
                    <Valor value={r.receitasPrevistas} />
                  </td>
                  <td className="tabular px-4 py-2.5 text-right">
                    <Valor value={r.despesasPrevistas} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
