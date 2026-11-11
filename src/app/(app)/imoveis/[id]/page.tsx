import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowLeftRight, FileText, Pencil } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireApiScope } from "@/features/familia/scope";
import { aviso } from "@/features/financas/avisos";
import { MOTIVO_SEM_PAPEL_IMOVEIS, buscarImovel, lerImovelId } from "@/features/imoveis/api";
import { podeAlterarImoveis, resolveFamilyContext } from "@/lib/family/context";
import { ImovelDetalhe } from "@/features/imoveis/components/imovel-detalhe";

export const metadata: Metadata = { title: "Imóvel" };

async function Conteudo({ params, searchParams }: PageProps<"/imoveis/[id]">) {
  const [{ id: raw }, query] = await Promise.all([params, searchParams]);
  const id = lerImovelId(raw);
  if (id === null) notFound();
  const retorno = `/imoveis/${id}`;

  const scope = await requireApiScope(retorno);
  if (!scope.ok) return scope.view;

  const [result, contexto] = await Promise.all([buscarImovel(scope.accessToken, id), resolveFamilyContext(scope.accessToken)]);
  const podeEditar = (contexto.status === "selecionada" || contexto.status === "escolher") && podeAlterarImoveis(contexto.familias);
  if (!result.ok) {
    return <ApiErrorState error={result.error} retryHref={retorno} recurso="o imóvel" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }
  const mensagem = aviso(query.aviso);

  return (
    <div className="grid gap-4">
      {mensagem ? <Notice tone="success">{mensagem}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href="/imoveis">
            <ArrowLeft aria-hidden="true" />
            Voltar para imóveis
          </Link>
        </Button>
        {podeEditar ? (
          <Button asChild size="sm">
            <Link href={`/imoveis/${id}/editar`}>
              <Pencil aria-hidden="true" />
              Editar
            </Link>
          </Button>
        ) : null}
        <Button asChild variant="outline" size="sm">
          <Link href={`/financas/lancamentos?mes=todas&imovel=${id}`}>
            <ArrowLeftRight aria-hidden="true" />
            Lançamentos do imóvel
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href={`/documentos?imovel=${id}`}>
            <FileText aria-hidden="true" />
            Documentos
          </Link>
        </Button>
      </div>
      {!podeEditar ? <Notice tone="info">{MOTIVO_SEM_PAPEL_IMOVEIS}</Notice> : null}
      <ImovelDetalhe imovel={result.data} />
    </div>
  );
}

export default function ImovelPage(props: PageProps<"/imoveis/[id]">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Detalhe do imóvel" />
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando imóvel…</span>
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
          </div>
        }
      >
        <Conteudo {...props} />
      </Suspense>
    </div>
  );
}
