import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireFamilyScope } from "@/features/familia/scope";
import { isUuidLike } from "@/features/financas/ids";
import { buscarManutencao } from "@/features/manutencoes/api";
import { ManutencaoForm } from "@/features/manutencoes/components/manutencao-form";
import { carregarImoveisManutencao, nomeDoImovel } from "@/features/manutencoes/loaders";
import { podeEditar } from "@/features/manutencoes/regras";
import { valoresIniciais } from "@/features/manutencoes/schemas";

export const metadata: Metadata = { title: "Editar manutenção" };

async function Conteudo({ params }: { params: PageProps<"/manutencoes/[id]/editar">["params"] }) {
  const { id } = await params;
  if (!isUuidLike(id)) notFound();
  const retorno = `/manutencoes/${id}/editar`;

  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const [r, imoveis] = await Promise.all([buscarManutencao(scope, id), carregarImoveisManutencao(scope)]);
  if (!r.ok) {
    return <ApiErrorState error={r.error} retryHref={retorno} recurso="a manutenção" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }
  const m = r.data;
  if (!podeEditar(m.status)) {
    return (
      <div className="grid justify-items-start gap-3">
        <Notice tone="info">Manutenções concluídas ou canceladas não podem ser editadas.</Notice>
        <Button asChild variant="outline" size="sm">
          <Link href={`/manutencoes/${m.id}`}>Voltar para a manutenção</Link>
        </Button>
      </div>
    );
  }

  return (
    <div data-slot="card" className="rounded-xl border bg-card p-4 sm:p-6">
      <ManutencaoForm id={m.id} inicial={valoresIniciais(m)} imoveis={null} imovelAtual={nomeDoImovel(imoveis.nomes, m.imovelId)} />
    </div>
  );
}

export default function EditarManutencaoPage({ params }: PageProps<"/manutencoes/[id]/editar">) {
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Editar manutenção"
        description="Todos os campos editáveis são enviados juntos. A situação muda pelas ações do detalhe."
      />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando manutenção…</span>
            <Skeleton className="h-[30rem] rounded-xl" />
          </div>
        }
      >
        <Conteudo params={params} />
      </Suspense>
    </div>
  );
}
