import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Pencil } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireFamilyScope } from "@/features/familia/scope";
import { buscarCategoria, buscarLancamento, listarContas, listarImoveisAutorizados } from "@/features/financas/api";
import { aviso } from "@/features/financas/avisos";
import { FinancasNav } from "@/features/financas/components/financas-nav";
import { LancamentoDetalhe } from "@/features/financas/components/lancamentos/lancamento-detalhe";
import { PagamentoDialog } from "@/features/financas/components/lancamentos/pagamento-dialog";
import { isUuidLike } from "@/features/financas/ids";
import { motivoBloqueio } from "@/features/financas/lancamentos";
import { currentCivilDate, formatCivilDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

export const metadata: Metadata = { title: "Lançamento · Finanças" };

async function Conteudo({ params, searchParams }: PageProps<"/financas/lancamentos/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuidLike(id)) notFound();
  const retorno = `/financas/lancamentos/${id}`;

  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const result = await buscarLancamento(scope, id);
  if (!result.ok) {
    return <ApiErrorState error={result.error} retryHref={retorno} recurso="o lançamento" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }
  const l = result.data;

  // Nomes auxiliares: falhas aqui não impedem a exibição do lançamento.
  const [contas, categoria, imoveis] = await Promise.all([
    listarContas(scope),
    buscarCategoria(scope, l.categoriaId),
    l.imovelId !== null ? listarImoveisAutorizados(scope.accessToken) : Promise.resolve(null),
  ]);
  const mensagem = aviso(query.aviso);
  const bloqueio = motivoBloqueio(l.status);
  const hoje = currentCivilDate(new Date());

  return (
    <div className="grid gap-4">
      {mensagem ? <Notice tone="success">{mensagem}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href="/financas/lancamentos">
            <ArrowLeft aria-hidden="true" />
            Voltar para a lista
          </Link>
        </Button>
        {bloqueio === null ? (
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/financas/lancamentos/${l.id}/editar`}>
                <Pencil aria-hidden="true" />
                Editar
              </Link>
            </Button>
            <PagamentoDialog
              id={l.id}
              descricao={l.descricao}
              valor={formatBRL(l.valor)}
              vencimento={formatCivilDate(l.vencimento)}
              hoje={hoje}
            />
          </>
        ) : null}
      </div>
      {bloqueio ? <Notice tone="info">{bloqueio}</Notice> : null}
      <LancamentoDetalhe
        lancamento={l}
        usuarioAtualId={scope.user.id}
        hoje={hoje}
        contaNome={contas.ok ? (contas.data.find((c) => c.id === l.contaId)?.nome ?? null) : null}
        categoriaNome={categoria.ok ? `${categoria.data.nome}${categoria.data.ativa ? "" : " (desativada)"}` : null}
        imovelNome={imoveis && imoveis.ok ? (imoveis.data.find((i) => i.id === l.imovelId)?.descricao ?? null) : null}
      />
    </div>
  );
}

export default function LancamentoPage(props: PageProps<"/financas/lancamentos/[id]">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Detalhe do lançamento" />
      <FinancasNav atual="lancamentos" />
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando lançamento…</span>
            <Skeleton className="h-36 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        }
      >
        <Conteudo {...props} />
      </Suspense>
    </div>
  );
}
