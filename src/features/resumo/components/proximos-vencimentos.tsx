import Link from "next/link";
import { CalendarClock, TriangleAlert } from "lucide-react";

import { listarLancamentos, type Acesso } from "@/features/financas/api";
import { diasEntre, montarAgenda } from "@/features/pagamentos/agenda";
import { formatCivilDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

/**
 * Próximos vencimentos (30 dias) e vencidos, a partir dos lançamentos
 * previstos devolvidos pela API (todas as competências, até 500). Falhas
 * aqui não derrubam o painel: o bloco apenas informa a indisponibilidade.
 */
export async function ProximosVencimentos({ acesso, hoje }: { acesso: Acesso; hoje: string }) {
  const result = await listarLancamentos(acesso, { mes: null, imovelId: null });
  if (!result.ok) {
    return (
      <section aria-labelledby="vencimentos-titulo" data-slot="card" className="grid gap-2 rounded-xl border bg-card p-4 sm:p-5">
        <h2 id="vencimentos-titulo" className="text-base font-semibold">
          Próximos vencimentos
        </h2>
        <p role="status" className="text-sm text-muted-foreground">
          Não foi possível consultar os lançamentos agora.
        </p>
      </section>
    );
  }
  const agenda = montarAgenda(result.data, hoje);
  const proximos = agenda.aVencer.filter((l) => l.vencimento !== null && diasEntre(hoje, l.vencimento) <= 30).slice(0, 5);
  const vencidos = agenda.vencidos.length;

  return (
    <section aria-labelledby="vencimentos-titulo" data-slot="card" className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="vencimentos-titulo" className="text-base font-semibold">
          Próximos vencimentos
        </h2>
        <Link href="/pagamentos" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          Ver pagamentos
        </Link>
      </div>
      {vencidos > 0 ? (
        <p className="flex items-center gap-1.5 text-sm">
          <TriangleAlert className="size-4 text-warning" aria-hidden="true" />
          {vencidos} {vencidos === 1 ? "lançamento previsto vencido" : "lançamentos previstos vencidos"}.{" "}
          <Link href="/pagamentos?situacao=vencidos" className="font-medium underline underline-offset-2">
            Ver vencidos
          </Link>
        </p>
      ) : null}
      {proximos.length === 0 ? (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <CalendarClock className="size-4" aria-hidden="true" />
          Nenhum vencimento previsto nos próximos 30 dias.
        </p>
      ) : (
        <ul className="divide-y">
          {proximos.map((l) => (
            <li key={l.id}>
              <Link href={`/financas/lancamentos/${l.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 hover:bg-muted/40">
                <span className="grid min-w-0">
                  <span className="truncate text-sm font-medium">{l.descricao}</span>
                  <span className="tabular text-xs text-muted-foreground">
                    {formatCivilDate(l.vencimento)} · {l.tipo === "RECEITA" ? "a receber" : "a pagar"}
                  </span>
                </span>
                <span className="tabular text-sm font-semibold">{formatBRL(l.valor)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
