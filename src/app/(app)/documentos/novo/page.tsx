import type { Metadata } from "next";
import { Suspense } from "react";

import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireFamilyScope } from "@/features/familia/scope";
import { DocumentoEnvioForm } from "@/features/documentos/components/documento-envio-form";
import { carregarApoioDocumentos } from "@/features/documentos/loaders";

export const metadata: Metadata = { title: "Enviar documento" };

type Params = Record<string, string | string[] | undefined>;

async function Conteudo({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const scope = await requireFamilyScope("/documentos/novo");
  if (!scope.ok) return scope.view;
  const apoio = await carregarApoioDocumentos(scope);
  const imovel = typeof params.imovel === "string" && /^[1-9]\d{0,15}$/.test(params.imovel) ? params.imovel : undefined;
  const lancamento = typeof params.lancamento === "string" && /^[0-9a-f-]{36}$/i.test(params.lancamento) ? params.lancamento.toLowerCase() : undefined;

  return (
    <div className="grid gap-4">
      <Notice tone="info">
        A API aceita até 10 MB, mas o envio passa pelo servidor deste site, que recebe no máximo 4,5 MB por requisição.
        Por isso o limite aqui é de 4 MB por arquivo.
      </Notice>
      <div data-slot="card" className="rounded-xl border bg-card p-4 sm:p-6">
        <DocumentoEnvioForm
          imoveis={apoio.imoveis}
          motivoImoveis={apoio.motivoImoveis}
          lancamentos={apoio.lancamentos}
          inicial={lancamento ? { vinculo: "lancamento", lancamentoId: lancamento } : imovel ? { vinculo: "imovel", imovelId: imovel } : {}}
        />
      </div>
    </div>
  );
}

export default function NovoDocumentoPage({ searchParams }: PageProps<"/documentos/novo">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Enviar documento" description="Cada documento se refere a um imóvel ou a um lançamento da família." />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando formulário…</span>
            <Skeleton className="h-96 rounded-xl" />
          </div>
        }
      >
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
