import type { Metadata } from "next";
import { Suspense } from "react";

import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireFamilyScope } from "@/features/familia/scope";
import { ImovelForm } from "@/features/imoveis/components/imovel-form";
import { imovelValoresIniciais } from "@/features/imoveis/schemas";

export const metadata: Metadata = { title: "Cadastrar imóvel" };

async function Conteudo() {
  // O cadastro usa a família do contexto do servidor; sem família, o formulário não é exibido.
  const scope = await requireFamilyScope("/imoveis/novo");
  if (!scope.ok) return scope.view;
  if (scope.familia.papel !== "ADMIN") {
    return (
      <Notice tone="info">
        Somente administradores da família {scope.familia.nome ? `"${scope.familia.nome}"` : "atual"} podem cadastrar imóveis. Peça a um
        administrador para fazer o cadastro.
      </Notice>
    );
  }
  return (
    <div className="grid gap-4">
      <Notice tone="info">
        O imóvel é vinculado à família atual. A API exige papel de administrador da família e recusa duplicidade de CNM,
        de matrícula no mesmo cartório ou de cadastro municipal.
      </Notice>
      <div data-slot="card" className="rounded-xl border bg-card p-4 sm:p-6">
        <ImovelForm id={null} inicial={imovelValoresIniciais(null)} />
      </div>
    </div>
  );
}

export default function NovoImovelPage() {
  return (
    <div className="grid gap-6">
      <PageHeader title="Cadastrar imóvel" description="Descrição e valor do imóvel são obrigatórios." />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando formulário…</span>
            <Skeleton className="h-[40rem] rounded-xl" />
          </div>
        }
      >
        <Conteudo />
      </Suspense>
    </div>
  );
}
