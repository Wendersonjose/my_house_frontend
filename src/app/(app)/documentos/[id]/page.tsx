import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Download } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireFamilyScope } from "@/features/familia/scope";
import { aviso } from "@/features/financas/avisos";
import { isUuidLike } from "@/features/financas/ids";
import { rotuloMembro } from "@/features/financas/lancamentos";
import { buscarDocumento } from "@/features/documentos/api";
import { DocumentoAcoes } from "@/features/documentos/components/documento-acoes";
import { rotuloVinculo } from "@/features/documentos/components/documentos-lista";
import { falhaDownload } from "@/features/documentos/download";
import { carregarApoioDocumentos } from "@/features/documentos/loaders";
import { FORMATOS_ACEITOS, formatBytes, rotuloTipoDocumento } from "@/features/documentos/types";
import { formatInstant } from "@/lib/dates";

export const metadata: Metadata = { title: "Documento" };

function Item({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm wrap-anywhere">{children}</dd>
    </div>
  );
}

async function Conteudo({ params, searchParams }: PageProps<"/documentos/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuidLike(id)) notFound();
  const retorno = `/documentos/${id}`;

  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const [result, apoio] = await Promise.all([buscarDocumento(scope, id), carregarApoioDocumentos(scope)]);
  if (!result.ok) {
    return <ApiErrorState error={result.error} retryHref={retorno} recurso="o documento" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }
  const d = result.data;
  const mensagem = aviso(query.aviso);
  const falha = falhaDownload(query.falha);
  const vinculoHref = d.imovelId !== null ? `/imoveis/${d.imovelId}` : d.lancamentoId ? `/financas/lancamentos/${d.lancamentoId}` : null;

  return (
    <div className="grid gap-4">
      {mensagem ? <Notice tone="success">{mensagem}</Notice> : null}
      {falha ? <Notice tone="error">{falha}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href="/documentos">
            <ArrowLeft aria-hidden="true" />
            Voltar para documentos
          </Link>
        </Button>
        <Button asChild size="sm">
          <a href={`/documentos/${d.id}/arquivo`}>
            <Download aria-hidden="true" />
            Baixar arquivo
          </a>
        </Button>
      </div>
      <section aria-labelledby="doc-titulo" data-slot="card" className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
        <div className="grid gap-1">
          <p className="text-xs text-muted-foreground">{rotuloTipoDocumento(d.tipoDocumento)}</p>
          <h2 id="doc-titulo" className="text-lg font-semibold wrap-anywhere">
            {d.descricao}
          </h2>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2">
          <Item rotulo="Arquivo">{d.nomeOriginal}</Item>
          <Item rotulo="Formato e tamanho">
            {(FORMATOS_ACEITOS as Record<string, string>)[d.mimeType] ?? d.mimeType} · {formatBytes(d.tamanhoBytes)}
          </Item>
          <Item rotulo="Refere-se a">
            {vinculoHref ? (
              <Link href={vinculoHref} className="underline underline-offset-2">
                {rotuloVinculo(d, apoio.nomes)}
              </Link>
            ) : (
              rotuloVinculo(d, apoio.nomes)
            )}
          </Item>
          <Item rotulo="Enviado por">{rotuloMembro(d.autorUsuarioId, scope.user.id)}</Item>
          <Item rotulo="Enviado em">{formatInstant(d.criadoEm) ?? "Não informado"}</Item>
        </dl>
        <DocumentoAcoes documento={d} />
      </section>
    </div>
  );
}

export default function DocumentoPage(props: PageProps<"/documentos/[id]">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Documento" />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando documento…</span>
            <Skeleton className="h-64 rounded-xl" />
          </div>
        }
      >
        <Conteudo {...props} />
      </Suspense>
    </div>
  );
}
