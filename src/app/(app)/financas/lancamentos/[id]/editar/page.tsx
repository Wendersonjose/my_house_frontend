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
import { buscarLancamento } from "@/features/financas/api";
import { FinancasNav } from "@/features/financas/components/financas-nav";
import { LancamentoForm } from "@/features/financas/components/lancamentos/lancamento-form";
import { isUuidLike } from "@/features/financas/ids";
import { motivoBloqueio, valoresIniciais } from "@/features/financas/lancamentos";
import { carregarDadosApoio } from "@/features/financas/loaders";
import { currentCompetencia } from "@/lib/dates";

export const metadata: Metadata = { title: "Editar lançamento · Finanças" };

async function Conteudo({ params }: { params: PageProps<"/financas/lancamentos/[id]/editar">["params"] }) {
  const { id } = await params;
  if (!isUuidLike(id)) notFound();
  const retorno = `/financas/lancamentos/${id}/editar`;

  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const [lancamento, apoio] = await Promise.all([buscarLancamento(scope, id), carregarDadosApoio(scope)]);
  if (!lancamento.ok) {
    return <ApiErrorState error={lancamento.error} retryHref={retorno} recurso="o lançamento" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }
  if (!apoio.ok) {
    return <ApiErrorState error={apoio.error} retryHref={retorno} recurso="contas e categorias" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }

  const l = lancamento.data;
  const bloqueio = motivoBloqueio(l.status);
  if (bloqueio) {
    return (
      <div className="grid justify-items-start gap-3">
        <Notice tone="info">{bloqueio}</Notice>
        <Button asChild variant="outline" size="sm">
          <Link href={`/financas/lancamentos/${l.id}`}>Voltar para o lançamento</Link>
        </Button>
      </div>
    );
  }
  const inicial = valoresIniciais(l, currentCompetencia(new Date()));
  const avisos: string[] = [];
  // O PUT exige conta e categoria ativas; referências inativas precisam ser trocadas.
  if (!apoio.contas.some((c) => c.id === l.contaId)) {
    inicial.contaId = "";
    avisos.push("A conta original está inativa ou indisponível. Escolha outra conta para salvar.");
  }
  if (!apoio.categorias.some((c) => c.id === l.categoriaId && c.tipo === l.tipo)) {
    inicial.categoriaId = "";
    avisos.push("A categoria original foi desativada. Escolha outra categoria do mesmo tipo para salvar.");
  }

  return (
    <div data-slot="card" className="rounded-xl border bg-card p-4 sm:p-6">
      <LancamentoForm
        id={l.id}
        inicial={inicial}
        statusOriginal={l.status}
        contas={apoio.contas}
        categorias={apoio.categorias}
        imoveis={apoio.imoveis}
        motivoImoveis={apoio.motivoImoveis}
        avisos={avisos}
      />
    </div>
  );
}

export default function EditarLancamentoPage({ params }: PageProps<"/financas/lancamentos/[id]/editar">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Editar lançamento" description="Só lançamentos previstos podem ser editados. Para marcar como pago, use Registrar pagamento no detalhe." />
      <FinancasNav atual="lancamentos" />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando lançamento…</span>
            <Skeleton className="h-[32rem] rounded-xl" />
          </div>
        }
      >
        <Conteudo params={params} />
      </Suspense>
    </div>
  );
}
