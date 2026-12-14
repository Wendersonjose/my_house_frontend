import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { listarFornecedores } from "@/features/cotacoes/api";
import { CotacaoForm } from "@/features/cotacoes/components/cotacao-form";
import { ContextoManutencao } from "@/features/cotacoes/components/navegacao";
import { cotacoesEditaveis } from "@/features/cotacoes/regras";
import { valoresIniciaisCotacao } from "@/features/cotacoes/schemas";
import { requireFamilyScope } from "@/features/familia/scope";
import { isUuidLike } from "@/features/financas/ids";
import { buscarManutencao } from "@/features/manutencoes/api";
import { currentCivilDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Nova cotação" };

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuidLike(id)) notFound();
  const retorno = `/manutencoes/${id}/cotacoes/nova`;
  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const [m, fornecedores] = await Promise.all([buscarManutencao(scope, id), listarFornecedores(scope)]);
  if (!m.ok) {
    return <ApiErrorState error={m.error} retryHref={retorno} recurso="a manutenção" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }
  const voltar = (
    <Button asChild variant="outline" size="sm" className="justify-self-start">
      <Link href={`/manutencoes/${id}/cotacoes`}>
        <ArrowLeft aria-hidden="true" />
        Voltar para cotações
      </Link>
    </Button>
  );
  if (!cotacoesEditaveis(m.data.status)) {
    return (
      <div className="grid gap-4">
        {voltar}
        <ContextoManutencao m={m.data} />
        <Notice tone="info">Esta manutenção foi concluída ou cancelada: não é possível cadastrar novas cotações.</Notice>
      </div>
    );
  }
  if (!fornecedores.ok && fornecedores.error.kind === "unauthorized") {
    return <ApiErrorState error={fornecedores.error} retryHref={retorno} sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }

  const opcoes = fornecedores.ok ? fornecedores.data.map((f) => ({ id: f.id, nome: f.nome })) : null;
  return (
    <div className="grid gap-4">
      {voltar}
      <ContextoManutencao m={m.data} />
      <div data-slot="card" className="rounded-xl border bg-card p-4 sm:p-6">
        <CotacaoForm
          manutencaoId={id}
          cotacaoId={null}
          inicial={valoresIniciaisCotacao(null, currentCivilDate(new Date()), opcoes?.length === 1 ? opcoes[0].id : "")}
          fornecedores={opcoes}
          motivoFornecedores={fornecedores.ok ? null : "Não foi possível consultar os fornecedores da família. Recarregue a página para tentar de novo."}
        />
      </div>
    </div>
  );
}

export default function NovaCotacaoPage({ params }: PageProps<"/manutencoes/[id]/cotacoes/nova">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Nova cotação" description="Registre a proposta de um fornecedor. Os itens são adicionados em seguida." />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando formulário…</span>
            <Skeleton className="h-96 rounded-xl" />
          </div>
        }
      >
        <Conteudo params={params} />
      </Suspense>
    </div>
  );
}
