import Link from "next/link";
import { ArrowLeftRight, ChevronRight, TriangleAlert } from "lucide-react";

import { Notice } from "@/components/feedback/notice";
import { StatusPanel } from "@/components/feedback/status-panel";
import { formatCivilDate, formatCompetencia, type Competencia } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

import { estaVencido } from "../../lancamentos";
import type { Lancamento } from "../../types";
import { StatusBadge, TipoBadge, VencidoBadge } from "./badges";

const recebidos = (n: number) => (n === 1 ? "recebido" : "recebidos");

export type Nomes = {
  contas: Map<string, string>;
  categorias: Map<string, string>;
  imoveis: Map<number, string>;
};

export function LancamentosLista({
  lancamentos,
  totalRecebido,
  limite,
  nomes,
  hoje,
  filtrosLocaisAtivos,
}: {
  lancamentos: Lancamento[];
  /** Quantidade devolvida pela API antes dos filtros locais. */
  totalRecebido: number;
  limite: number;
  nomes: Nomes;
  hoje: string;
  filtrosLocaisAtivos: boolean;
}) {
  return (
    <section aria-labelledby="lista-lancamentos" className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="lista-lancamentos" className="text-base font-semibold">
          Lançamentos
        </h2>
        <p className="text-xs text-muted-foreground" role="status">
          {filtrosLocaisAtivos
            ? `${lancamentos.length} de ${totalRecebido} ${recebidos(totalRecebido)} da API (filtro local aplicado)`
            : `${totalRecebido} ${recebidos(totalRecebido)} da API`}
        </p>
      </div>

      {totalRecebido >= limite ? (
        <Notice tone="info">
          A API devolve no máximo {limite} lançamentos por consulta e não oferece paginação. Use os filtros de competência
          ou imóvel para reduzir o recorte.
        </Notice>
      ) : null}

      {lancamentos.length === 0 ? (
        <StatusPanel icon={ArrowLeftRight} title="Nenhum lançamento encontrado" role="status" headingLevel={3}>
          <p>
            {totalRecebido > 0
              ? "Nenhum lançamento da lista corresponde ao tipo ou à situação escolhidos."
              : "Não há lançamentos para o recorte consultado."}
          </p>
        </StatusPanel>
      ) : (
        <ul data-slot="card" className="divide-y rounded-xl border bg-card">
          {lancamentos.map((l) => {
            const vencido = estaVencido(l, hoje);
            return (
              <li key={l.id}>
                <Link
                  href={`/financas/lancamentos/${l.id}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/50"
                >
                  <div className="grid min-w-0 gap-1">
                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="font-medium wrap-anywhere">{l.descricao}</span>
                      <TipoBadge tipo={l.tipo} />
                      <StatusBadge status={l.status} />
                      {vencido ? <VencidoBadge /> : null}
                    </span>
                    <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span>
                        Venc. <span className={cn("tabular", vencido && "font-medium text-warning")}>{formatCivilDate(l.vencimento) ?? "não informado"}</span>
                      </span>
                      <span>Competência {formatCompetencia(l.competencia.slice(0, 7) as Competencia)}</span>
                      <span>{nomes.categorias.get(l.categoriaId) ?? "Categoria inativa"}</span>
                      <span>{nomes.contas.get(l.contaId) ?? "Conta inativa"}</span>
                      {l.imovelId !== null ? <span>{nomes.imoveis.get(l.imovelId) ?? `Imóvel #${l.imovelId}`}</span> : null}
                    </span>
                  </div>
                  <span className="flex items-center gap-1">
                    <span
                      className={cn(
                        "tabular text-right text-sm font-semibold",
                        l.status === "CANCELADO" && "text-muted-foreground line-through",
                      )}
                    >
                      <span className="sr-only">{l.tipo === "RECEITA" ? "Receita de " : "Despesa de "}</span>
                      {l.tipo === "DESPESA" ? "−" : "+"}
                      {formatBRL(l.valor)}
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {lancamentos.some((l) => estaVencido(l, hoje)) ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <TriangleAlert className="size-3.5 text-warning" aria-hidden="true" />
          &quot;Vencido&quot;: lançamento previsto com vencimento anterior a hoje ({formatCivilDate(hoje)}). O registro de
          pagamento entra no módulo Pagamentos.
        </p>
      ) : null}
    </section>
  );
}
