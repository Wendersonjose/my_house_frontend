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
import { buscarCotacao } from "@/features/cotacoes/api";
import { CotacaoCabecalho, CotacaoItensTabela } from "@/features/cotacoes/components/cotacao-detalhe";
import { nomeFornecedor } from "@/features/cotacoes/components/cotacoes-lista";
import { ContextoManutencao } from "@/features/cotacoes/components/navegacao";
import { SelecaoToggle } from "@/features/cotacoes/components/selecao-toggle";
import { cotacoesEditaveis, podeSelecionar } from "@/features/cotacoes/regras";
import { requireFamilyScope } from "@/features/familia/scope";
import { aviso } from "@/features/financas/avisos";
import { isUuidLike } from "@/features/financas/ids";
import { buscarManutencao } from "@/features/manutencoes/api";
import type { ApiError } from "@/lib/api/errors";

export const metadata: Metadata = { title: "Cotação" };

async function Conteudo({ params, searchParams }: PageProps<"/manutencoes/[id]/cotacoes/[cotacaoId]">) {
  const [{ id, cotacaoId }, query] = await Promise.all([params, searchParams]);
  if (!isUuidLike(id) || !isUuidLike(cotacaoId)) notFound();
  const retorno = `/manutencoes/${id}/cotacoes/${cotacaoId}`;
  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const [m, c] = await Promise.all([buscarManutencao(scope, id), buscarCotacao(scope, id, cotacaoId)]);
  const falha = (error: ApiError, recurso: string) => (
    <ApiErrorState error={error} retryHref={retorno} recurso={recurso} sessionAction={<SessionExpiredAction returnTo={retorno} />} />
  );
  if (!m.ok) return falha(m.error, "a manutenção");
  if (!c.ok) return falha(c.error, "a cotação");

  const cot = c.data;
  const editavel = cotacoesEditaveis(m.data.status);
  const mensagem = aviso(query.aviso);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={`/manutencoes/${id}/cotacoes`}>
            <ArrowLeft aria-hidden="true" />
            Voltar para cotações
          </Link>
        </Button>
        {editavel ? (
          <Button asChild variant="outline" size="sm">
            <Link href={`/manutencoes/${id}/cotacoes/${cotacaoId}/editar`}>
              <Pencil aria-hidden="true" />
              Editar cotação
            </Link>
          </Button>
        ) : null}
      </div>
      <ContextoManutencao m={m.data} />
      {mensagem ? <Notice tone="success">{mensagem}</Notice> : null}
      {editavel ? (
        <section aria-label="Seleção da cotação" data-slot="card" className="grid gap-2 rounded-xl border bg-card p-4">
          <p className="text-sm font-medium">Seleção</p>
          <p className="text-xs text-muted-foreground">
            Selecionar não desmarca as outras cotações, não muda a situação da manutenção e não cria lançamento financeiro.
          </p>
          <SelecaoToggle manutencaoId={id} cotacaoId={cot.id} fornecedor={nomeFornecedor(cot)} selecionada={cot.selecionada} semItens={!podeSelecionar(cot)} />
        </section>
      ) : (
        <Notice tone="info">
          Manutenção {m.data.status === "CONCLUIDA" ? "concluída" : "cancelada"}: esta cotação está em modo somente leitura.
        </Notice>
      )}
      <CotacaoCabecalho c={cot} />
      <CotacaoItensTabela c={cot} editavel={editavel} />
    </div>
  );
}

export default function CotacaoPage(props: PageProps<"/manutencoes/[id]/cotacoes/[cotacaoId]">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Detalhe da cotação" />
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando cotação…</span>
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        }
      >
        <Conteudo {...props} />
      </Suspense>
    </div>
  );
}
