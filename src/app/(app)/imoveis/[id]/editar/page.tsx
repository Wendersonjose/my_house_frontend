import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireApiScope } from "@/features/familia/scope";
import { buscarImovel, lerImovelId } from "@/features/imoveis/api";
import { ImovelForm } from "@/features/imoveis/components/imovel-form";
import { imovelValoresIniciais } from "@/features/imoveis/schemas";

export const metadata: Metadata = { title: "Editar imóvel" };

async function Conteudo({ params }: { params: PageProps<"/imoveis/[id]/editar">["params"] }) {
  const id = lerImovelId((await params).id);
  if (id === null) notFound();
  const retorno = `/imoveis/${id}/editar`;

  const scope = await requireApiScope(retorno);
  if (!scope.ok) return scope.view;

  const result = await buscarImovel(scope.accessToken, id);
  if (!result.ok) {
    return <ApiErrorState error={result.error} retryHref={retorno} recurso="o imóvel" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }

  return (
    <div className="grid gap-4">
      <Notice tone="info">
        Pela regra da família, só administradores alteram imóveis. A API publicada ainda não exige esse papel na edição; a
        restrição depende do backend. Campos já preenchidos não podem ser apagados pela API, apenas corrigidos.
      </Notice>
      <div data-slot="card" className="rounded-xl border bg-card p-4 sm:p-6">
        <ImovelForm id={id} inicial={imovelValoresIniciais(result.data)} />
      </div>
    </div>
  );
}

export default function EditarImovelPage({ params }: PageProps<"/imoveis/[id]/editar">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Editar imóvel" description="Somente os campos alterados são enviados à API." />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando imóvel…</span>
            <Skeleton className="h-[40rem] rounded-xl" />
          </div>
        }
      >
        <Conteudo params={params} />
      </Suspense>
    </div>
  );
}
