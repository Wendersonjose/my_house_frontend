import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

import type { Agenda } from "../agenda";

function Card({ titulo, linhas, destaque }: { titulo: string; linhas: { rotulo: string; qtd: number; valor: bigint }[]; destaque?: boolean }) {
  return (
    <div data-slot="card" className={cn("grid gap-2 rounded-xl border bg-card p-4", destaque && "border-warning/50")}>
      <dt className="text-sm font-medium">{titulo}</dt>
      <dd className="grid gap-1">
        {linhas.map((l) => (
          <p key={l.rotulo} className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
            <span className="text-muted-foreground">
              {l.rotulo} ({l.qtd})
            </span>
            <span className="tabular font-semibold">{formatBRL(l.valor)}</span>
          </p>
        ))}
      </dd>
    </div>
  );
}

/** Totais calculados sobre os lançamentos carregados (não é saldo bancário). */
export function AgendaResumo({ agenda }: { agenda: Agenda }) {
  const { vencidos, aVencer, efetivados } = agenda.totais;
  const linhas = (t: typeof vencidos, receita: string, despesa: string) => [
    { rotulo: despesa, qtd: t.DESPESA.quantidade, valor: t.DESPESA.valor },
    { rotulo: receita, qtd: t.RECEITA.quantidade, valor: t.RECEITA.valor },
  ];
  return (
    <section aria-labelledby="agenda-resumo" className="grid gap-2">
      <h2 id="agenda-resumo" className="sr-only">
        Resumo dos valores
      </h2>
      <dl className="grid gap-3 sm:grid-cols-3">
        <Card titulo="Vencidos" destaque={vencidos.DESPESA.quantidade + vencidos.RECEITA.quantidade > 0} linhas={linhas(vencidos, "A receber", "A pagar")} />
        <Card titulo="A vencer" linhas={linhas(aVencer, "A receber", "A pagar")} />
        <Card titulo="Efetivados" linhas={linhas(efetivados, "Recebidos", "Pagos")} />
      </dl>
      <p className="text-xs text-muted-foreground">
        Totais somados sobre os lançamentos carregados da API no recorte escolhido. Não representam saldo bancário.
      </p>
    </section>
  );
}
