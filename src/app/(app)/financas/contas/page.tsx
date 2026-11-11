import type { Metadata } from "next";
import { Suspense } from "react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireFamilyScope } from "@/features/familia/scope";
import { listarContas } from "@/features/financas/api";
import { ContaForm } from "@/features/financas/components/contas/conta-form";
import { ContasLista } from "@/features/financas/components/contas/contas-lista";
import { FinancasNav } from "@/features/financas/components/financas-nav";

export const metadata: Metadata = { title: "Contas · Finanças" };

const RETORNO = "/financas/contas";

async function Conteudo() {
  const scope = await requireFamilyScope(RETORNO);
  if (!scope.ok) return scope.view;

  const result = await listarContas(scope);
  if (!result.ok) {
    return (
      <ApiErrorState
        error={result.error}
        retryHref={RETORNO}
        recurso="as contas"
        sessionAction={<SessionExpiredAction returnTo={RETORNO} />}
      />
    );
  }

  return (
    <div className="grid gap-6">
      <section aria-labelledby="nova-conta" data-slot="card" className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
        <div className="grid gap-1">
          <h2 id="nova-conta" className="text-base font-semibold">
            Nova conta
          </h2>
          <p className="text-xs text-muted-foreground">
            A API não oferece edição nem exclusão de contas; confira os dados antes de salvar.
          </p>
        </div>
        <ContaForm />
      </section>
      <ContasLista contas={result.data} />
    </div>
  );
}

export default function ContasPage() {
  return (
    <div className="grid gap-6">
      <PageHeader title="Contas" description="Contas bancárias e carteiras usadas nos lançamentos da família." />
      <FinancasNav atual="contas" />
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando contas…</span>
            <Skeleton className="h-56 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
        }
      >
        <Conteudo />
      </Suspense>
    </div>
  );
}
