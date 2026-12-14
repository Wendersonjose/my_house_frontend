import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Plus } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { listarCotacoes } from "@/features/cotacoes/api";
import { CotacoesLista, EscolherComparacao, SemCotacoes } from "@/features/cotacoes/components/cotacoes-lista";
import { FiltrosCotacoes } from "@/features/cotacoes/components/filtros";
import { AbasManutencao, ContextoManutencao } from "@/features/cotacoes/components/navegacao";
import { ResumoCotacoesCards } from "@/features/cotacoes/components/resumo";
import {
  aplicarFiltrosCotacao,
  cotacoesEditaveis,
  filtrosCotacaoParaQuery,
  fornecedoresDaLista,
  lerFiltrosCotacao,
  resumirCotacoes,
  temFiltroCotacao,
} from "@/features/cotacoes/regras";
import { requireFamilyScope } from "@/features/familia/scope";
import { aviso } from "@/features/financas/avisos";
import { isUuidLike } from "@/features/financas/ids";
import { buscarManutencao } from "@/features/manutencoes/api";
import type { ApiError } from "@/lib/api/errors";

export const metadata: Metadata = { title: "Cotações da manutenção" };

async function Conteudo({ params, searchParams }: PageProps<"/manutencoes/[id]/cotacoes">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuidLike(id)) notFound();
  const filtros = lerFiltrosCotacao(query);
  const qs = filtrosCotacaoParaQuery(filtros);
  const retorno = `/manutencoes/${id}/cotacoes${qs ? `?${qs}` : ""}`;

  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const [m, lista] = await Promise.all([buscarManutencao(scope, id), listarCotacoes(scope, id)]);
  const falha = (error: ApiError, recurso: string) => (
    <ApiErrorState error={error} retryHref={retorno} recurso={recurso} sessionAction={<SessionExpiredAction returnTo={retorno} />} />
  );
  if (!m.ok) return falha(m.error, "a manutenção");
  if (!lista.ok) return falha(lista.error, "as cotações desta manutenção");

  const editavel = cotacoesEditaveis(m.data.status);
  const visiveis = aplicarFiltrosCotacao(lista.data, filtros);
  const filtrado = temFiltroCotacao(filtros);
  const mensagem = aviso(query.aviso);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ContextoManutencao m={m.data} />
        {editavel ? (
          <Button asChild className="h-9">
            <Link href={`/manutencoes/${id}/cotacoes/nova`}>
              <Plus aria-hidden="true" />
              Nova cotação
            </Link>
          </Button>
        ) : null}
      </div>
      {mensagem ? <Notice tone="success">{mensagem}</Notice> : null}
      {!editavel ? (
        <Notice tone="info">
          Manutenção {m.data.status === "CONCLUIDA" ? "concluída" : "cancelada"}: as cotações estão em modo somente leitura.
        </Notice>
      ) : null}
      <ResumoCotacoesCards r={resumirCotacoes(lista.data, m.data.valorEstimado)} />
      {lista.data.length > 0 ? <FiltrosCotacoes manutencaoId={id} filtros={filtros} fornecedores={fornecedoresDaLista(lista.data)} /> : null}
      {lista.data.length > 0 ? (
        <p role="status" className="text-xs text-muted-foreground">
          {filtrado
            ? `${visiveis.length} de ${lista.data.length} cotações (filtro nesta página)`
            : `${lista.data.length} ${lista.data.length === 1 ? "cotação" : "cotações"}`}
        </p>
      ) : null}
      {visiveis.length === 0 ? <SemCotacoes filtrado={filtrado} editavel={editavel} /> : <CotacoesLista lista={visiveis} manutencaoId={id} editavel={editavel} />}
      <EscolherComparacao lista={lista.data} manutencaoId={id} />
    </div>
  );
}

export default function CotacoesPage(props: PageProps<"/manutencoes/[id]/cotacoes">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Cotações" description="Propostas de fornecedores para esta manutenção. Várias podem ser selecionadas ao mesmo tempo." />
      <Suspense fallback={<Skeleton className="h-10 rounded-lg" />}>
        <Abas params={props.params} />
      </Suspense>
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando cotações…</span>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
            </div>
            <Skeleton className="h-64 rounded-xl" />
          </div>
        }
      >
        <Conteudo {...props} />
      </Suspense>
    </div>
  );
}

async function Abas({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuidLike(id)) return null;
  return <AbasManutencao id={id} ativa="cotacoes" />;
}
