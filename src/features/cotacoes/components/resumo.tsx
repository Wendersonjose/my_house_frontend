import { formatBRL } from "@/lib/money";

import type { ResumoCotacoes } from "../regras";

function Card({ rotulo, valor, dica }: { rotulo: string; valor: string; dica?: string }) {
  return (
    <dl className="grid gap-0.5 rounded-xl border bg-card p-3">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="tabular text-lg font-semibold tracking-tight whitespace-nowrap sm:text-xl">{valor}</dd>
      {dica ? <dd className="text-xs text-muted-foreground">{dica}</dd> : null}
    </dl>
  );
}

function textoDiferenca(d: bigint): { valor: string; dica: string } {
  if (d === BigInt(0)) return { valor: formatBRL(d), dica: "Selecionado igual à estimativa" };
  return d > BigInt(0)
    ? { valor: formatBRL(d), dica: "Selecionado abaixo da estimativa" }
    : { valor: formatBRL(-d), dica: "Selecionado acima da estimativa" };
}

/**
 * Indicadores calculados nesta página sobre a lista devolvida pela API.
 * Valores de propostas, não despesas pagas.
 */
export function ResumoCotacoesCards({ r }: { r: ResumoCotacoes }) {
  const dif = r.diferenca === null ? null : textoDiferenca(r.diferenca);
  return (
    <section aria-labelledby="ind-cotacoes" className="grid gap-3">
      <h2 id="ind-cotacoes" className="sr-only">
        Indicadores das cotações
      </h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Card rotulo="Cotações" valor={String(r.total)} />
        <Card rotulo="Selecionadas" valor={String(r.selecionadas)} />
        <Card rotulo="Total selecionado" valor={formatBRL(r.totalSelecionado)} dica="Soma das propostas selecionadas" />
        {r.estimado !== null && dif ? (
          <>
            <Card rotulo="Estimado da manutenção" valor={formatBRL(r.estimado)} dica="Estimativa, não despesa" />
            <Card rotulo="Diferença" valor={dif.valor} dica={dif.dica} />
          </>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        Valores de propostas comerciais: selecionar uma cotação não registra pagamento, compra nem contrato. Várias cotações podem ser
        selecionadas ao mesmo tempo (por exemplo, material e mão de obra).
      </p>
    </section>
  );
}
