import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, GitCompareArrows } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { StatusPanel } from "@/components/feedback/status-panel";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { buscarCotacao } from "@/features/cotacoes/api";
import { ComparacaoCotacoes } from "@/features/cotacoes/components/comparacao";
import { ContextoManutencao } from "@/features/cotacoes/components/navegacao";
import { MAX_COMPARACAO, lerIdsComparacao } from "@/features/cotacoes/regras";
import { requireFamilyScope } from "@/features/familia/scope";
import { isUuidLike } from "@/features/financas/ids";
import { buscarManutencao } from "@/features/manutencoes/api";

export const metadata: Metadata = { title: "Comparar cotações" };

async function Conteudo({ params, searchParams }: PageProps<"/manutencoes/[id]/cotacoes/comparar">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuidLike(id)) notFound();
  const ids = lerIdsComparacao(query.c);
  const retorno = `/manutencoes/${id}/cotacoes/comparar${ids.length ? `?${ids.map((c) => `c=${c}`).join("&")}` : ""}`;
  const voltar = (
    <Button asChild variant="outline" size="sm" className="justify-self-start">
      <Link href={`/manutencoes/${id}/cotacoes`}>
        <ArrowLeft aria-hidden="true" />
        Voltar para cotações
      </Link>
    </Button>
  );

  if (ids.length < 2) {
    return (
      <div className="grid gap-4">
        {voltar}
        <StatusPanel icon={GitCompareArrows} title="Escolha ao menos duas cotações" role="status" headingLevel={2}>
          <p>Na lista de cotações, marque de 2 a {MAX_COMPARACAO} propostas em &quot;Comparar propostas&quot;.</p>
        </StatusPanel>
      </div>
    );
  }

  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  // Uma consulta por cotação, em paralelo (a API não tem endpoint de comparação).
  const [m, ...detalhes] = await Promise.all([buscarManutencao(scope, id), ...ids.map((c) => buscarCotacao(scope, id, c))]);
  if (!m.ok) {
    return <ApiErrorState error={m.error} retryHref={retorno} recurso="a manutenção" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }
  const cotacoes = [];
  for (const d of detalhes) {
    if (!d.ok) {
      return (
        <div className="grid gap-4">
          {voltar}
          <ApiErrorState error={d.error} retryHref={retorno} recurso="uma das cotações escolhidas" sessionAction={<SessionExpiredAction returnTo={retorno} />} />
        </div>
      );
    }
    cotacoes.push(d.data);
  }

  return (
    <div className="grid gap-4">
      {voltar}
      <ContextoManutencao m={m.data} />
      <ComparacaoCotacoes cotacoes={cotacoes} />
    </div>
  );
}

export default function CompararCotacoesPage(props: PageProps<"/manutencoes/[id]/cotacoes/comparar">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Comparar cotações" description="Propostas lado a lado. A escolha continua sendo sua: selecione as cotações na lista ou no detalhe." />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando comparação…</span>
            <Skeleton className="h-96 rounded-xl" />
          </div>
        }
      >
        <Conteudo {...props} />
      </Suspense>
    </div>
  );
}
