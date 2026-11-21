import Link from "next/link";
import { ChevronRight, Wrench } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { formatCivilDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

import { estaAtrasada } from "../regras";
import { ROTULO_TIPO_MANUTENCAO, STATUS_MANUTENCAO, ROTULO_STATUS_MANUTENCAO, type Manutencao } from "../types";
import { AcoesStatus } from "./acoes-status";
import { AtrasadaBadge, PrioridadeBadge, StatusManutencaoBadge } from "./badges";

export type NomesImoveis = Map<number, string>;
const nomeImovel = (n: NomesImoveis, id: number) => n.get(id) ?? `Imóvel #${id}`;
const valor = (m: Manutencao) => (m.valorEstimado === null ? "—" : formatBRL(m.valorEstimado));

export function SemManutencoes({ filtrado }: { filtrado: boolean }) {
  return (
    <StatusPanel icon={Wrench} title={filtrado ? "Nenhuma manutenção encontrada" : "Nenhuma manutenção cadastrada"} role="status" headingLevel={2}>
      <p>{filtrado ? "Nenhuma manutenção corresponde aos filtros. Limpe os filtros para ver todas." : "Cadastre a primeira manutenção, reforma ou melhoria do imóvel."}</p>
    </StatusPanel>
  );
}

/** Tabela a partir de lg; cartões no celular e no tablet (sem rolagem lateral). */
export function ManutencoesTabela({ lista, nomes, hoje }: { lista: Manutencao[]; nomes: NomesImoveis; hoje: string }) {
  return (
    <section aria-labelledby="lista-manut" className="grid gap-3">
      <h2 id="lista-manut" className="sr-only">
        Lista de manutenções
      </h2>
      <ul data-slot="card" className="divide-y rounded-xl border bg-card lg:hidden">
        {lista.map((m) => {
          const atrasada = estaAtrasada(m, hoje);
          return (
            <li key={m.id} className="grid gap-2 px-4 py-3">
              <Link href={`/manutencoes/${m.id}`} className="grid gap-1 rounded-md hover:bg-muted/40">
                <span className="flex min-w-0 items-start justify-between gap-2">
                  <span className="font-medium wrap-anywhere">{m.titulo}</span>
                  <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </span>
                <span className="flex flex-wrap gap-1.5">
                  <StatusManutencaoBadge status={m.status} />
                  <PrioridadeBadge prioridade={m.prioridade} />
                  {atrasada ? <AtrasadaBadge /> : null}
                </span>
                <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                  <span>{nomeImovel(nomes, m.imovelId)}</span>
                  {m.ambiente ? <span>{m.ambiente}</span> : null}
                  <span>{ROTULO_TIPO_MANUTENCAO[m.tipo]}</span>
                  <span className={cn("tabular", atrasada && "font-medium text-warning")}>Prevista {formatCivilDate(m.dataPrevista) ?? "sem data"}</span>
                  <span className="tabular">Estimado {valor(m)}</span>
                </span>
              </Link>
              <AcoesStatus id={m.id} titulo={m.titulo} status={m.status} compacto />
            </li>
          );
        })}
      </ul>

      <div data-slot="card" className="hidden overflow-x-auto rounded-xl border bg-card lg:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Manutenções com imóvel, ambiente, tipo, prioridade, situação, valor estimado e data prevista</caption>
          <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-medium">Título</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Imóvel</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Ambiente</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Tipo</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Prioridade</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Situação</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Estimado</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Prevista</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((m) => {
              const atrasada = estaAtrasada(m, hoje);
              return (
                <tr key={m.id} className="border-t align-middle first:border-t-0">
                  <th scope="row" className="max-w-[16rem] px-3 py-2.5 text-left font-medium">
                    <Link href={`/manutencoes/${m.id}`} className="underline-offset-4 wrap-anywhere hover:underline">
                      {m.titulo}
                    </Link>
                  </th>
                  <td className="px-3 py-2.5">{nomeImovel(nomes, m.imovelId)}</td>
                  <td className="px-3 py-2.5">{m.ambiente ?? <span className="text-muted-foreground">—</span>}</td>
                  <td className="px-3 py-2.5">{ROTULO_TIPO_MANUTENCAO[m.tipo]}</td>
                  <td className="px-3 py-2.5">
                    <PrioridadeBadge prioridade={m.prioridade} />
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="flex flex-wrap gap-1">
                      <StatusManutencaoBadge status={m.status} />
                      {atrasada ? <AtrasadaBadge /> : null}
                    </span>
                  </td>
                  <td className="tabular px-3 py-2.5 text-right">{valor(m)}</td>
                  <td className={cn("tabular px-3 py-2.5 text-right", atrasada && "font-medium text-warning")}>{formatCivilDate(m.dataPrevista) ?? "—"}</td>
                  <td className="px-3 py-2.5 text-right">
                    <span className="inline-flex justify-end">
                      <AcoesStatus id={m.id} titulo={m.titulo} status={m.status} compacto />
                    </span>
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

/**
 * Kanban por situação. Sem arrastar e soltar: a mudança de situação usa as
 * mesmas ações permitidas (menu "Situação"), e o card só muda de coluna
 * depois da confirmação da API.
 */
export function ManutencoesKanban({ lista, nomes, hoje }: { lista: Manutencao[]; nomes: NomesImoveis; hoje: string }) {
  return (
    <section aria-labelledby="kanban-manut" className="grid gap-3">
      <h2 id="kanban-manut" className="sr-only">
        Manutenções por situação
      </h2>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {STATUS_MANUTENCAO.map((s) => {
          const coluna = lista.filter((m) => m.status === s);
          return (
            <section key={s} aria-labelledby={`col-${s}`} className="grid min-w-0 content-start gap-2 rounded-xl border bg-muted/30 p-2">
              <h3 id={`col-${s}`} className="flex items-center justify-between gap-2 px-1 text-sm font-semibold">
                <StatusManutencaoBadge status={s} />
                <span className="tabular text-xs text-muted-foreground">
                  {coluna.length}
                  <span className="sr-only"> em {ROTULO_STATUS_MANUTENCAO[s]}</span>
                </span>
              </h3>
              {coluna.length === 0 ? (
                <p className="px-1 py-3 text-center text-xs text-muted-foreground">Nenhuma</p>
              ) : (
                <ul className="grid gap-2">
                  {coluna.map((m) => {
                    const atrasada = estaAtrasada(m, hoje);
                    return (
                      <li key={m.id} data-slot="card" className="grid gap-2 rounded-lg border bg-card p-3">
                        <Link href={`/manutencoes/${m.id}`} className="text-sm font-medium wrap-anywhere underline-offset-4 hover:underline">
                          {m.titulo}
                        </Link>
                        <span className="flex flex-wrap gap-1">
                          <PrioridadeBadge prioridade={m.prioridade} />
                          {atrasada ? <AtrasadaBadge /> : null}
                        </span>
                        <dl className="grid gap-0.5 text-xs text-muted-foreground">
                          <div className="flex justify-between gap-2">
                            <dt>Imóvel</dt>
                            <dd className="truncate text-right text-foreground">{nomeImovel(nomes, m.imovelId)}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>Ambiente</dt>
                            <dd className="truncate text-right text-foreground">{m.ambiente ?? "—"}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>Estimado</dt>
                            <dd className="tabular text-right text-foreground">{valor(m)}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>Prevista</dt>
                            <dd className={cn("tabular text-right", atrasada ? "font-medium text-warning" : "text-foreground")}>
                              {formatCivilDate(m.dataPrevista) ?? "—"}
                            </dd>
                          </div>
                        </dl>
                        <AcoesStatus id={m.id} titulo={m.titulo} status={m.status} compacto />
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
