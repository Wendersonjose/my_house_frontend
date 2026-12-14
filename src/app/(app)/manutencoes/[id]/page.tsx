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
import { AbasManutencao } from "@/features/cotacoes/components/navegacao";
import { requireFamilyScope } from "@/features/familia/scope";
import { aviso } from "@/features/financas/avisos";
import { isUuidLike } from "@/features/financas/ids";
import { buscarManutencao } from "@/features/manutencoes/api";
import { AcoesStatus } from "@/features/manutencoes/components/acoes-status";
import { ManutencaoDetalhe } from "@/features/manutencoes/components/manutencao-detalhe";
import { carregarImoveisManutencao, nomeDoImovel } from "@/features/manutencoes/loaders";
import { podeEditar } from "@/features/manutencoes/regras";
import { currentCivilDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Manutenção" };

async function Conteudo({ params, searchParams }: PageProps<"/manutencoes/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuidLike(id)) notFound();
  const retorno = `/manutencoes/${id}`;

  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const [r, imoveis] = await Promise.all([buscarManutencao(scope, id), carregarImoveisManutencao(scope)]);
  if (!r.ok) {
    return <ApiErrorState error={r.error} retryHref={retorno} recurso="a manutenção" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }
  const m = r.data;
  const mensagem = aviso(query.aviso);
  const editavel = podeEditar(m.status);

  return (
    <div className="grid gap-4">
      <AbasManutencao id={m.id} ativa="detalhes" />
      {mensagem ? <Notice tone="success">{mensagem}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href="/manutencoes">
            <ArrowLeft aria-hidden="true" />
            Voltar para manutenções
          </Link>
        </Button>
        {editavel ? (
          <Button asChild variant="outline" size="sm">
            <Link href={`/manutencoes/${m.id}/editar`}>
              <Pencil aria-hidden="true" />
              Editar
            </Link>
          </Button>
        ) : null}
      </div>
      {editavel ? (
        <section aria-label="Mudar situação" data-slot="card" className="grid gap-2 rounded-xl border bg-card p-4">
          <p className="text-sm font-medium">Próximos passos</p>
          <AcoesStatus id={m.id} titulo={m.titulo} status={m.status} />
        </section>
      ) : (
        <Notice tone="info">Manutenção {m.status === "CONCLUIDA" ? "concluída" : "cancelada"}: não pode ser editada nem mudar de situação.</Notice>
      )}
      <ManutencaoDetalhe m={m} imovelNome={nomeDoImovel(imoveis.nomes, m.imovelId)} hoje={currentCivilDate(new Date())} />
    </div>
  );
}

export default function ManutencaoPage(props: PageProps<"/manutencoes/[id]">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Detalhe da manutenção" />
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando manutenção…</span>
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        }
      >
        <Conteudo {...props} />
      </Suspense>
    </div>
  );
}
