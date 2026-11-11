import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireFamilyScope } from "@/features/familia/scope";
import { LIMITE_LANCAMENTOS, listarLancamentos } from "@/features/financas/api";
import { FinancasNav } from "@/features/financas/components/financas-nav";
import { LancamentoFiltros } from "@/features/financas/components/lancamentos/lancamento-filtros";
import { LancamentosLista } from "@/features/financas/components/lancamentos/lancamentos-lista";
import { aplicarFiltrosLocais, filtrosParaQuery, lerFiltros, temFiltroLocal } from "@/features/financas/lancamentos";
import { carregarDadosApoio } from "@/features/financas/loaders";
import { currentCivilDate, currentCompetencia } from "@/lib/dates";

export const metadata: Metadata = { title: "Lançamentos · Finanças" };

async function Conteudo({ searchParams }: { searchParams: PageProps<"/financas/lancamentos">["searchParams"] }) {
  const params = await searchParams;
  const scope = await requireFamilyScope("/financas/lancamentos");
  if (!scope.ok) return scope.view;

  const agora = new Date();
  const competenciaAtual = currentCompetencia(agora);
  const hoje = currentCivilDate(agora);
  const filtros = lerFiltros(params, competenciaAtual);
  const retorno = `/financas/lancamentos?${filtrosParaQuery(filtros)}`;

  const [apoio, lista] = await Promise.all([
    carregarDadosApoio(scope),
    listarLancamentos(scope, { mes: filtros.mes, imovelId: filtros.imovelId }),
  ]);
  const erro = !lista.ok ? lista.error : !apoio.ok ? apoio.error : null;
  if (erro || !lista.ok || !apoio.ok) {
    return (
      <ApiErrorState
        error={erro!}
        retryHref={retorno}
        recurso="os lançamentos"
        sessionAction={<SessionExpiredAction returnTo={retorno} />}
      />
    );
  }

  const visiveis = aplicarFiltrosLocais(lista.data, filtros);
  return (
    <div className="grid gap-6">
      <LancamentoFiltros
        filtros={filtros}
        competenciaAtual={competenciaAtual}
        imoveis={apoio.imoveis}
        motivoImoveis={apoio.motivoImoveis}
        contas={apoio.contas}
        categorias={apoio.categorias}
      />
      <LancamentosLista
        lancamentos={visiveis}
        totalRecebido={lista.data.length}
        limite={LIMITE_LANCAMENTOS}
        hoje={hoje}
        filtrosLocaisAtivos={temFiltroLocal(filtros)}
        nomes={{
          contas: new Map(apoio.contas.map((c) => [c.id, c.nome])),
          categorias: new Map(apoio.categorias.map((c) => [c.id, c.nome])),
          imoveis: new Map((apoio.imoveis ?? []).map((i) => [i.id, i.descricao])),
        }}
      />
    </div>
  );
}

export default function LancamentosPage({ searchParams }: PageProps<"/financas/lancamentos">) {
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Lançamentos"
        description="Receitas e despesas da família por competência, com vencimento e situação."
        actions={
          <Button asChild className="h-9">
            <Link href="/financas/lancamentos/novo">
              <Plus aria-hidden="true" />
              Novo lançamento
            </Link>
          </Button>
        }
      />
      <FinancasNav atual="lancamentos" />
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando lançamentos…</span>
            <Skeleton className="h-36 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
          </div>
        }
      >
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
