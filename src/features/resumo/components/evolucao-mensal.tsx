import { formatCompetencia, formatCompetenciaCurta } from "@/lib/dates";
import { formatBRL, type Cents } from "@/lib/money";

import type { ResumoCompetencia } from "../types";

const SERIES = [
  { chave: "receitasEfetivadas", rotulo: "Receitas efetivadas", cor: "bg-chart-income" },
  { chave: "despesasEfetivadas", rotulo: "Despesas efetivadas", cor: "bg-chart-expense" },
] as const;

/** Altura proporcional em % (inteiro), sem ponto flutuante nos valores monetários. */
function altura(v: Cents | null, max: Cents): number {
  if (v === null || max <= BigInt(0) || v <= BigInt(0)) return 0;
  return Math.max(1, Number((v * BigInt(1000)) / max) / 10);
}

/**
 * Evolução mensal das receitas e despesas EFETIVADAS, com os dados do
 * GET …/financas/resumo. Um eixo só (R$), barras finas com 2px de
 * separação, legenda sempre visível e detalhe por mês ao passar o mouse ou
 * focar pelo teclado. A tabela "Histórico por competência" é a versão em
 * texto. Valores `null` aparecem como "não informado", nunca como zero.
 */
export function EvolucaoMensal({ resumos, limite = 12 }: { resumos: ResumoCompetencia[]; limite?: number }) {
  const meses = [...resumos].sort((a, b) => a.competencia.localeCompare(b.competencia)).slice(-limite);
  if (meses.length < 2) return null;
  const max = meses.reduce<Cents>((m, r) => {
    for (const s of SERIES) {
      const v = r[s.chave];
      if (v !== null && v > m) m = v;
    }
    return m;
  }, BigInt(0));

  return (
    <section aria-labelledby="evolucao-titulo" data-slot="card" className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="evolucao-titulo" className="text-base font-semibold">
          Evolução mensal (efetivados)
        </h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legenda">
          {SERIES.map((s) => (
            <li key={s.chave} className="flex items-center gap-1.5">
              <span className={`size-2.5 rounded-sm ${s.cor}`} aria-hidden="true" />
              {s.rotulo}
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
        <div className="tabular flex h-40 flex-col justify-between text-right text-[0.65rem] text-muted-foreground" aria-hidden="true">
          <span>{formatBRL(max)}</span>
          <span>R$ 0</span>
        </div>
        <ol className="relative flex h-40 items-end gap-1 border-b border-border sm:gap-2" aria-label="Receitas e despesas efetivadas por competência">
          <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border/60" aria-hidden="true" />
          {meses.map((r) => {
            const descricao = `${formatCompetencia(r.competencia)}: ${SERIES.map((s) => `${s.rotulo.toLowerCase()} ${r[s.chave] === null ? "não informadas" : formatBRL(r[s.chave]!)}`).join("; ")}`;
            return (
              <li key={r.competencia} className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 outline-none" tabIndex={0} aria-label={descricao}>
                {SERIES.map((s) => (
                  <span
                    key={s.chave}
                    className={`block w-full max-w-4 rounded-t-[4px] ${s.cor} transition-opacity group-hover:opacity-80`}
                    style={{ height: `${altura(r[s.chave], max)}%` }}
                    aria-hidden="true"
                  />
                ))}
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden w-max max-w-[14rem] -translate-x-1/2 rounded-md border bg-popover px-2 py-1.5 text-xs text-popover-foreground shadow-md group-hover:block group-focus-visible:block"
                >
                  <span className="block font-medium">{formatCompetencia(r.competencia)}</span>
                  {SERIES.map((s) => (
                    <span key={s.chave} className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-1">
                        <span className={`size-2 rounded-sm ${s.cor}`} aria-hidden="true" />
                        {s.rotulo.split(" ")[0]}
                      </span>
                      <span className="tabular">{r[s.chave] === null ? "—" : formatBRL(r[s.chave]!)}</span>
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ol>
        <span aria-hidden="true" />
        <ol className="flex gap-1 text-center text-[0.65rem] text-muted-foreground sm:gap-2" aria-hidden="true">
          {meses.map((r, i) => (
            <li key={r.competencia} className="min-w-0 flex-1 truncate">
              {/* Em telas estreitas, rótulos alternados evitam sobreposição. */}
              <span className={i % 2 === 1 && meses.length > 6 ? "hidden sm:inline" : undefined}>{formatCompetenciaCurta(r.competencia)}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-xs text-muted-foreground">
        Por competência, somente valores efetivados devolvidos pela API. Os valores exatos estão na tabela “Histórico por
        competência”. Não é saldo bancário.
      </p>
    </section>
  );
}
