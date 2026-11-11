import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { StatusBadge, TipoBadge, VencidoBadge } from "@/features/financas/components/lancamentos/badges";
import { PagamentoDialog } from "@/features/financas/components/lancamentos/pagamento-dialog";
import type { Nomes } from "@/features/financas/components/lancamentos/lancamentos-lista";
import type { Lancamento } from "@/features/financas/types";
import { formatCivilDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

import { diasEntre } from "../agenda";
import type { LucideIcon } from "lucide-react";

function prazo(l: Lancamento, hoje: string): string | null {
  if (l.status !== "PREVISTO" || !l.vencimento) return null;
  const d = diasEntre(hoje, l.vencimento);
  if (d < 0) return `venceu há ${-d} ${d === -1 ? "dia" : "dias"}`;
  if (d === 0) return "vence hoje";
  return `vence em ${d} ${d === 1 ? "dia" : "dias"}`;
}

/** Bloco da agenda (vencidos, a vencer ou efetivados), com ação de pagamento nos previstos. */
export function AgendaLista({
  id,
  titulo,
  icon,
  itens,
  vazio,
  hoje,
  nomes,
}: {
  id: string;
  titulo: string;
  icon: LucideIcon;
  itens: Lancamento[];
  vazio: string;
  hoje: string;
  nomes: Nomes;
}) {
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <h2 id={id} className="text-base font-semibold">
        {titulo} <span className="text-sm font-normal text-muted-foreground">({itens.length})</span>
      </h2>
      {itens.length === 0 ? (
        <StatusPanel icon={icon} title={vazio} role="status" headingLevel={3}>
          <p>Nada a mostrar no recorte consultado.</p>
        </StatusPanel>
      ) : (
        <ul data-slot="card" className="divide-y rounded-xl border bg-card">
          {itens.map((l) => {
            const p = prazo(l, hoje);
            const atrasado = p?.startsWith("venceu") ?? false;
            return (
              <li key={l.id} className="grid gap-2 px-4 py-3">
                <Link href={`/financas/lancamentos/${l.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md hover:bg-muted/40">
                  <span className="grid min-w-0 gap-1">
                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="font-medium wrap-anywhere">{l.descricao}</span>
                      <TipoBadge tipo={l.tipo} />
                      {l.status !== "PREVISTO" ? <StatusBadge status={l.status} /> : null}
                      {atrasado ? <VencidoBadge /> : null}
                    </span>
                    <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      {l.status === "EFETIVADO" ? (
                        <span>
                          {l.tipo === "RECEITA" ? "Recebido em" : "Pago em"} <span className="tabular">{formatCivilDate(l.efetivadoEm) ?? "—"}</span>
                        </span>
                      ) : (
                        <span>
                          Venc. <span className={cn("tabular", atrasado && "font-medium text-warning")}>{formatCivilDate(l.vencimento) ?? "não informado"}</span>
                          {p ? ` · ${p}` : ""}
                        </span>
                      )}
                      <span>{nomes.categorias.get(l.categoriaId) ?? "Categoria inativa"}</span>
                      <span>{nomes.contas.get(l.contaId) ?? "Conta inativa"}</span>
                    </span>
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="tabular text-right text-sm font-semibold">
                      <span className="sr-only">{l.tipo === "RECEITA" ? "Receita de " : "Despesa de "}</span>
                      {l.tipo === "DESPESA" ? "−" : "+"}
                      {formatBRL(l.valor)}
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </span>
                </Link>
                {l.status === "PREVISTO" ? (
                  <div>
                    <PagamentoDialog
                      id={l.id}
                      descricao={l.descricao}
                      valor={formatBRL(l.valor)}
                      vencimento={formatCivilDate(l.vencimento)}
                      hoje={hoje}
                      variant="outline"
                      destino="pagamentos"
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
