import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Columns3, List, Plus } from "lucide-react";

import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireFamilyScope } from "@/features/familia/scope";
import { aviso } from "@/features/financas/avisos";
import { listarManutencoes } from "@/features/manutencoes/api";
import { ErroManutencoes } from "@/features/manutencoes/components/estado-api";
import { FiltrosManutencoes } from "@/features/manutencoes/components/filtros";
import { IndicadoresManutencao } from "@/features/manutencoes/components/indicadores";
import { ManutencoesKanban, ManutencoesTabela, SemManutencoes } from "@/features/manutencoes/components/manutencoes-lista";
import { carregarImoveisManutencao } from "@/features/manutencoes/loaders";
import { ambientesDaLista, aplicarFiltros, calcularIndicadores, filtrosParaQuery, lerFiltros, temFiltro } from "@/features/manutencoes/regras";
import { currentCivilDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Manutenções" };

type Params = Record<string, string | string[] | undefined>;

async function Conteudo({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const filtros = lerFiltros(params);
  const retorno = `/manutencoes${filtrosParaQuery(filtros) ? `?${filtrosParaQuery(filtros)}` : ""}`;

  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const [lista, imoveis] = await Promise.all([listarManutencoes(scope), carregarImoveisManutencao(scope)]);
  if (!lista.ok) return <ErroManutencoes error={lista.error} retorno={retorno} />;

  const hoje = currentCivilDate(new Date());
  const visiveis = aplicarFiltros(lista.data, filtros, hoje);
  const filtrado = temFiltro(filtros);
  const imoveisFiltro = [...new Set(lista.data.map((m) => m.imovelId))].map((id) => ({ id, nome: imoveis.nomes.get(id) ?? `Imóvel #${id}` }));
  const mensagem = aviso(params.aviso);
  const aba = (visao: "tabela" | "kanban") => `/manutencoes?${filtrosParaQuery(filtros, { visao })}`;

  return (
    <div className="grid gap-6">
      {mensagem ? <Notice tone="success">{mensagem}</Notice> : null}
      <IndicadoresManutencao ind={calcularIndicadores(lista.data, hoje)} />
      <FiltrosManutencoes filtros={filtros} imoveis={imoveisFiltro} ambientes={ambientesDaLista(lista.data)} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-xs text-muted-foreground">
          {filtrado ? `${visiveis.length} de ${lista.data.length} manutenções (filtro nesta página)` : `${lista.data.length} manutenções`}
        </p>
        <nav aria-label="Modo de visualização" className="flex gap-1 rounded-lg border p-0.5">
          {(["tabela", "kanban"] as const).map((v) => (
            <Link
              key={v}
              href={aba(v)}
              aria-current={filtros.visao === v ? "page" : undefined}
              className={cn(
                "flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm",
                filtros.visao === v ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {v === "tabela" ? <List className="size-4" aria-hidden="true" /> : <Columns3 className="size-4" aria-hidden="true" />}
              {v === "tabela" ? "Tabela" : "Kanban"}
            </Link>
          ))}
        </nav>
      </div>

      {visiveis.length === 0 ? (
        <SemManutencoes filtrado={filtrado} />
      ) : filtros.visao === "kanban" ? (
        <ManutencoesKanban lista={visiveis} nomes={imoveis.nomes} hoje={hoje} />
      ) : (
        <ManutencoesTabela lista={visiveis} nomes={imoveis.nomes} hoje={hoje} />
      )}
    </div>
  );
}

export default function ManutencoesPage({ searchParams }: PageProps<"/manutencoes">) {
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Manutenções"
        description="Manutenções preventivas e corretivas, reformas e melhorias dos imóveis da família."
        actions={
          <Button asChild className="h-9">
            <Link href="/manutencoes/nova">
              <Plus aria-hidden="true" />
              Nova manutenção
            </Link>
          </Button>
        }
      />
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando manutenções…</span>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
            </div>
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        }
      >
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
