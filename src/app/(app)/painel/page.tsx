import type { Metadata } from "next";
import { Suspense } from "react";

import { ResumoSection } from "@/features/resumo/components/resumo-section";
import { ResumoSkeleton } from "@/features/resumo/components/resumo-skeleton";

export const metadata: Metadata = { title: "Painel" };

export default function PainelPage({ searchParams }: PageProps<"/painel">) {
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Resumo mensal</h1>
        <p className="text-sm text-muted-foreground">
          Receitas e despesas da família por competência, com previstos e efetivados separados.
        </p>
      </div>
      <Suspense fallback={<ResumoSkeleton />}>
        <ResumoSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
