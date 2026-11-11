import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Filter, Upload } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { selectClass } from "@/components/forms/styles";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireFamilyScope } from "@/features/familia/scope";
import { aviso } from "@/features/financas/avisos";
import { listarDocumentos } from "@/features/documentos/api";
import { DocumentosLista } from "@/features/documentos/components/documentos-lista";
import { carregarApoioDocumentos } from "@/features/documentos/loaders";
import { TIPO_DOCUMENTO_RE, rotuloTipoDocumento } from "@/features/documentos/types";

export const metadata: Metadata = { title: "Documentos" };

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Conteudo({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const imovelRaw = one(params.imovel);
  const imovelId = /^[1-9]\d{0,15}$/.test(imovelRaw) ? Number(imovelRaw) : null;
  const vinculo = one(params.vinculo) === "imovel" || one(params.vinculo) === "lancamento" ? one(params.vinculo) : "";
  const tipo = TIPO_DOCUMENTO_RE.test(one(params.tipo)) ? one(params.tipo) : "";
  const retorno = "/documentos";

  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const [docs, apoio] = await Promise.all([listarDocumentos(scope), carregarApoioDocumentos(scope)]);
  if (!docs.ok) {
    return <ApiErrorState error={docs.error} retryHref={retorno} recurso="os documentos" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }
  const visiveis = docs.data.filter(
    (d) =>
      (imovelId === null || d.imovelId === imovelId) &&
      (!vinculo || (vinculo === "imovel" ? d.imovelId !== null : d.lancamentoId !== null)) &&
      (!tipo || d.tipoDocumento === tipo),
  );
  const tipos = [...new Set(docs.data.map((d) => d.tipoDocumento))].sort();
  const mensagem = aviso(params.aviso);

  return (
    <div className="grid gap-4">
      {mensagem ? <Notice tone="success">{mensagem}</Notice> : null}
      <form method="get" action="/documentos" aria-label="Filtros de documentos" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto] lg:items-end">
        <div className="grid gap-1.5">
          <label htmlFor="doc-f-vinculo" className="text-sm font-medium">
            Vínculo
          </label>
          <select id="doc-f-vinculo" name="vinculo" defaultValue={vinculo} className={selectClass}>
            <option value="">Imóveis e lançamentos</option>
            <option value="imovel">Somente imóveis</option>
            <option value="lancamento">Somente lançamentos</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="doc-f-imovel" className="text-sm font-medium">
            Imóvel
          </label>
          <select id="doc-f-imovel" name="imovel" defaultValue={imovelId === null ? "" : String(imovelId)} className={selectClass}>
            <option value="">Todos</option>
            {(apoio.imoveis ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="doc-f-tipo" className="text-sm font-medium">
            Tipo
          </label>
          <select id="doc-f-tipo" name="tipo" defaultValue={tipo} className={selectClass}>
            <option value="">Todos</option>
            {tipos.map((t) => (
              <option key={t} value={t}>
                {rotuloTipoDocumento(t)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="sm" className="h-9">
            <Filter aria-hidden="true" />
            Filtrar
          </Button>
          <Button asChild variant="ghost" size="sm" className="h-9">
            <Link href="/documentos">Limpar</Link>
          </Button>
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-3 lg:col-span-4">
          A API devolve todos os documentos ativos da família; os filtros são aplicados nesta página.
        </p>
      </form>
      <DocumentosLista documentos={visiveis} total={docs.data.length} nomes={apoio.nomes} />
    </div>
  );
}

export default function DocumentosPage({ searchParams }: PageProps<"/documentos">) {
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Documentos"
        description="Arquivos dos imóveis e dos lançamentos, com acesso restrito à família."
        actions={
          <Button asChild className="h-9">
            <Link href="/documentos/novo">
              <Upload aria-hidden="true" />
              Enviar documento
            </Link>
          </Button>
        }
      />
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando documentos…</span>
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        }
      >
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
