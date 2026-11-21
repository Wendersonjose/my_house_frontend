import Link from "next/link";

import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

import type { Indicadores } from "../regras";
import { ROTULO_STATUS_MANUTENCAO, STATUS_MANUTENCAO } from "../types";

function Card({ rotulo, valor, href, destaque, dica }: { rotulo: string; valor: string; href?: string; destaque?: boolean; dica?: string }) {
  const corpo = (
    <>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="tabular text-xl font-semibold tracking-tight">{valor}</dd>
      {dica ? <dd className="text-xs text-muted-foreground">{dica}</dd> : null}
    </>
  );
  const cls = cn("grid gap-0.5 rounded-xl border bg-card p-3", destaque && "border-warning/60", href && "transition-colors hover:bg-muted/40");
  return href ? (
    <Link href={href} className={cls}>
      <dl className="grid gap-0.5">{corpo}</dl>
    </Link>
  ) : (
    <dl className={cls}>{corpo}</dl>
  );
}

/** Indicadores calculados no navegador a partir da lista devolvida pela API. */
export function IndicadoresManutencao({ ind }: { ind: Indicadores }) {
  return (
    <section aria-labelledby="ind-manut" className="grid gap-3">
      <h2 id="ind-manut" className="sr-only">
        Indicadores de manutenções
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card rotulo="Total" valor={String(ind.total)} href="/manutencoes" />
        <Card rotulo="Urgentes em aberto" valor={String(ind.urgentesAbertas)} href="/manutencoes?prioridade=URGENTE" destaque={ind.urgentesAbertas > 0} />
        <Card rotulo="Atrasadas" valor={String(ind.atrasadas)} href="/manutencoes?atrasadas=1" destaque={ind.atrasadas > 0} />
        <Card
          rotulo="Estimado em aberto"
          valor={formatBRL(ind.estimadoAbertas)}
          dica={ind.abertasSemEstimativa > 0 ? `${ind.abertasSemEstimativa} sem estimativa` : undefined}
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {STATUS_MANUTENCAO.map((s) => (
          <Card key={s} rotulo={ROTULO_STATUS_MANUTENCAO[s]} valor={String(ind.porStatus[s])} href={`/manutencoes?status=${s}`} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Contagens sobre as manutenções devolvidas pela API. &quot;Estimado em aberto&quot; soma os valores estimados das
        manutenções não concluídas nem canceladas; não é valor pago.
      </p>
    </section>
  );
}
