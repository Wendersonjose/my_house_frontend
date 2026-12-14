import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { buscarCotacao } from "@/features/cotacoes/api";
import { CotacaoForm } from "@/features/cotacoes/components/cotacao-form";
import { nomeFornecedor } from "@/features/cotacoes/components/cotacoes-lista";
import { ContextoManutencao } from "@/features/cotacoes/components/navegacao";
import { cotacoesEditaveis } from "@/features/cotacoes/regras";
import { valoresIniciaisCotacao } from "@/features/cotacoes/schemas";
import { requireFamilyScope } from "@/features/familia/scope";
import { isUuidLike } from "@/features/financas/ids";
import { buscarManutencao } from "@/features/manutencoes/api";
import type { ApiError } from "@/lib/api/errors";
import { currentCivilDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Editar cotação" };

async function Conteudo({ params }: { params: Promise<{ id: string; cotacaoId: string }> }) {
  const { id, cotacaoId } = await params;
  if (!isUuidLike(id) || !isUuidLike(cotacaoId)) notFound();
  const retorno = `/manutencoes/${id}/cotacoes/${cotacaoId}/editar`;
  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const [m, c] = await Promise.all([buscarManutencao(scope, id), buscarCotacao(scope, id, cotacaoId)]);
  const falha = (error: ApiError, recurso: string) => (
    <ApiErrorState error={error} retryHref={retorno} recurso={recurso} sessionAction={<SessionExpiredAction returnTo={retorno} />} />
  );
  if (!m.ok) return falha(m.error, "a manutenção");
  if (!c.ok) return falha(c.error, "a cotação");

  const voltar = (
    <Button asChild variant="outline" size="sm" className="justify-self-start">
      <Link href={`/manutencoes/${id}/cotacoes/${cotacaoId}`}>
        <ArrowLeft aria-hidden="true" />
        Voltar para a cotação
      </Link>
    </Button>
  );
  if (!cotacoesEditaveis(m.data.status)) {
    return (
      <div className="grid gap-4">
        {voltar}
        <ContextoManutencao m={m.data} />
        <Notice tone="info">Esta manutenção foi concluída ou cancelada: a cotação não pode mais ser editada.</Notice>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {voltar}
      <ContextoManutencao m={m.data} />
      <div data-slot="card" className="rounded-xl border bg-card p-4 sm:p-6">
        <CotacaoForm
          manutencaoId={id}
          cotacaoId={cotacaoId}
          inicial={valoresIniciaisCotacao(c.data, currentCivilDate(new Date()))}
          fornecedores={[]}
          fornecedorAtual={nomeFornecedor(c.data)}
        />
      </div>
    </div>
  );
}

export default function EditarCotacaoPage({ params }: PageProps<"/manutencoes/[id]/cotacoes/[cotacaoId]/editar">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Editar cotação" description="Número do orçamento, data e observações. Os itens são alterados no detalhe da cotação." />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando cotação…</span>
            <Skeleton className="h-80 rounded-xl" />
          </div>
        }
      >
        <Conteudo params={params} />
      </Suspense>
    </div>
  );
}
