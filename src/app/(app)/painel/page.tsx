import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { ResumoSection } from "@/features/resumo/components/resumo-section";
import { ResumoSkeleton } from "@/features/resumo/components/resumo-skeleton";

export const metadata: Metadata = { title: "Painel" };

export default function PainelPage({ searchParams }: PageProps<"/painel">) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <PageHeader
        title="Resumo mensal"
        description="Receitas e despesas da família por competência, com previstos e efetivados separados."
      />
      <Suspense fallback={<ResumoSkeleton />}>
        <ResumoSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
