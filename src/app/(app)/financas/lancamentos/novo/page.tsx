import type { Metadata } from "next";
import { Suspense } from "react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireFamilyScope } from "@/features/familia/scope";
import { FinancasNav } from "@/features/financas/components/financas-nav";
import { LancamentoForm } from "@/features/financas/components/lancamentos/lancamento-form";
import { PreRequisitosLancamento } from "@/features/financas/components/lancamentos/pre-requisitos";
import { valoresIniciais } from "@/features/financas/lancamentos";
import { carregarDadosApoio } from "@/features/financas/loaders";
import { currentCompetencia } from "@/lib/dates";

export const metadata: Metadata = { title: "Novo lançamento · Finanças" };

const RETORNO = "/financas/lancamentos/novo";

async function Conteudo() {
  const scope = await requireFamilyScope(RETORNO);
  if (!scope.ok) return scope.view;

  const apoio = await carregarDadosApoio(scope);
  if (!apoio.ok) {
    return <ApiErrorState error={apoio.error} retryHref={RETORNO} recurso="contas e categorias" sessionAction={<SessionExpiredAction returnTo={RETORNO} />} />;
  }
  if (apoio.contas.length === 0 || apoio.categorias.length === 0) {
    return <PreRequisitosLancamento semContas={apoio.contas.length === 0} semCategorias={apoio.categorias.length === 0} />;
  }

  return (
    <div data-slot="card" className="rounded-xl border bg-card p-4 sm:p-6">
      <LancamentoForm
        id={null}
        inicial={valoresIniciais(null, currentCompetencia(new Date()))}
        statusOriginal={null}
        contas={apoio.contas}
        categorias={apoio.categorias}
        imoveis={apoio.imoveis}
        motivoImoveis={apoio.motivoImoveis}
      />
    </div>
  );
}

export default function NovoLancamentoPage() {
  return (
    <div className="grid gap-6">
      <PageHeader title="Novo lançamento" description="A autoria é registrada pela API a partir da sua conta." />
      <FinancasNav atual="lancamentos" />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando formulário…</span>
            <Skeleton className="h-[32rem] rounded-xl" />
          </div>
        }
      >
        <Conteudo />
      </Suspense>
    </div>
  );
}
