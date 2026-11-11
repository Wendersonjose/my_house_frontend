import type { Metadata } from "next";
import { Suspense } from "react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireFamilyScope } from "@/features/familia/scope";
import { listarCategorias } from "@/features/financas/api";
import { aviso } from "@/features/financas/avisos";
import { CategoriaForm } from "@/features/financas/components/categorias/categoria-form";
import { CategoriasLista } from "@/features/financas/components/categorias/categorias-lista";
import { FinancasNav } from "@/features/financas/components/financas-nav";

export const metadata: Metadata = { title: "Categorias · Finanças" };

const RETORNO = "/financas/categorias";

async function Conteudo({ searchParams }: { searchParams: PageProps<"/financas/categorias">["searchParams"] }) {
  const params = await searchParams;
  const scope = await requireFamilyScope(RETORNO);
  if (!scope.ok) return scope.view;

  const result = await listarCategorias(scope);
  if (!result.ok) {
    return (
      <ApiErrorState
        error={result.error}
        retryHref={RETORNO}
        recurso="as categorias"
        sessionAction={<SessionExpiredAction returnTo={RETORNO} />}
      />
    );
  }

  const mensagem = aviso(params.aviso);
  return (
    <div className="grid gap-6">
      {mensagem ? <Notice tone="success">{mensagem}</Notice> : null}
      <section aria-labelledby="nova-categoria" data-slot="card" className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
        <h2 id="nova-categoria" className="text-base font-semibold">
          Nova categoria
        </h2>
        <CategoriaForm />
      </section>
      <CategoriasLista categorias={result.data} />
    </div>
  );
}

export default function CategoriasPage({ searchParams }: PageProps<"/financas/categorias">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Categorias" description="Classificação de receitas e despesas da família." />
      <FinancasNav atual="categorias" />
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando categorias…</span>
            <Skeleton className="h-44 rounded-xl" />
            <Skeleton className="h-56 rounded-xl" />
          </div>
        }
      >
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
