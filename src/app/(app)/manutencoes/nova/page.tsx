import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireFamilyScope } from "@/features/familia/scope";
import { ManutencaoForm } from "@/features/manutencoes/components/manutencao-form";
import { carregarImoveisManutencao } from "@/features/manutencoes/loaders";
import { valoresIniciais } from "@/features/manutencoes/schemas";

export const metadata: Metadata = { title: "Nova manutenção" };

type Params = Record<string, string | string[] | undefined>;

async function Conteudo({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const scope = await requireFamilyScope("/manutencoes/nova");
  if (!scope.ok) return scope.view;
  const imoveis = await carregarImoveisManutencao(scope);
  const pedido = typeof params.imovel === "string" && /^[1-9]\d{0,15}$/.test(params.imovel) ? Number(params.imovel) : null;
  // Pré-seleção só se o imóvel estiver entre as opções da família atual.
  const padrao = pedido !== null && imoveis.opcoes?.some((i) => i.id === pedido) ? pedido : imoveis.opcoes?.length === 1 ? imoveis.opcoes[0].id : null;

  return (
    <div data-slot="card" className="rounded-xl border bg-card p-4 sm:p-6">
      <ManutencaoForm id={null} inicial={valoresIniciais(null, padrao)} imoveis={imoveis.opcoes} motivoImoveis={imoveis.motivo} />
    </div>
  );
}

export default function NovaManutencaoPage({ searchParams }: PageProps<"/manutencoes/nova">) {
  return (
    <div className="grid gap-6">
      <PageHeader title="Nova manutenção" description="Imóvel, título e tipo são obrigatórios. A prioridade padrão é média." />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Carregando formulário…</span>
            <Skeleton className="h-[30rem] rounded-xl" />
          </div>
        }
      >
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
