import Link from "next/link";
import { Plus, Wrench } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Acesso } from "@/features/financas/api";
import { formatCivilDate } from "@/lib/dates";

import { listarManutencoes } from "../api";
import { calcularIndicadores, estaEncerrada } from "../regras";
import { PrioridadeBadge } from "./badges";

/**
 * Resumo discreto no painel. Falhas (inclusive a rota ainda não publicada)
 * não afetam o painel financeiro: o bloco só informa a indisponibilidade.
 */
export async function ResumoManutencoesPainel({ acesso, hoje }: { acesso: Acesso; hoje: string }) {
  const r = await listarManutencoes(acesso);
  const cabecalho = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="painel-manut" className="flex items-center gap-2 text-base font-semibold">
        <Wrench className="size-4 text-muted-foreground" aria-hidden="true" />
        Manutenções
      </h2>
      <div className="flex gap-2">
        <Button asChild size="sm" variant="outline">
          <Link href="/manutencoes/nova">
            <Plus aria-hidden="true" />
            Nova
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link href="/manutencoes">Ver todas</Link>
        </Button>
      </div>
    </div>
  );

  if (!r.ok) {
    return (
      <section aria-labelledby="painel-manut" data-slot="card" className="grid gap-2 rounded-xl border bg-card p-4 sm:p-5">
        {cabecalho}
        <p role="status" className="text-sm text-muted-foreground">
          {r.error.kind === "not_found" ? "O módulo de manutenções ainda não está disponível na API em uso." : "Não foi possível consultar as manutenções agora."}
        </p>
      </section>
    );
  }

  const ind = calcularIndicadores(r.data, hoje);
  const proximas = r.data
    .filter((m) => !estaEncerrada(m.status) && m.dataPrevista !== null && m.dataPrevista >= hoje)
    .sort((a, b) => a.dataPrevista!.localeCompare(b.dataPrevista!))
    .slice(0, 3);
  const numero = (rotulo: string, valor: number, href: string, destaque = false) => (
    <Link href={href} className={`grid rounded-lg border px-3 py-2 hover:bg-muted/40 ${destaque && valor > 0 ? "border-warning/60" : ""}`}>
      <span className="text-xs text-muted-foreground">{rotulo}</span>
      <span className="tabular text-lg font-semibold">{valor}</span>
    </Link>
  );

  return (
    <section aria-labelledby="painel-manut" data-slot="card" className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5">
      {cabecalho}
      <div className="grid grid-cols-3 gap-2">
        {numero("Em execução", ind.porStatus.EM_EXECUCAO, "/manutencoes?status=EM_EXECUCAO")}
        {numero("Urgentes", ind.urgentesAbertas, "/manutencoes?prioridade=URGENTE", true)}
        {numero("Atrasadas", ind.atrasadas, "/manutencoes?atrasadas=1", true)}
      </div>
      {proximas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma manutenção em aberto com data prevista a partir de hoje.</p>
      ) : (
        <ul className="divide-y" aria-label="Próximas manutenções">
          {proximas.map((m) => (
            <li key={m.id}>
              <Link href={`/manutencoes/${m.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2 hover:bg-muted/40">
                <span className="grid min-w-0">
                  <span className="truncate text-sm font-medium">{m.titulo}</span>
                  <span className="tabular text-xs text-muted-foreground">Prevista {formatCivilDate(m.dataPrevista)}</span>
                </span>
                <PrioridadeBadge prioridade={m.prioridade} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
