import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { ThemeSelector } from "@/components/theme/theme-selector";
import { Skeleton } from "@/components/ui/skeleton";
import { SituacaoIntegracao } from "@/features/configuracoes/components/situacao-integracao";
import { getModulo } from "@/features/modulos/catalogo";
import { RecursosModulo } from "@/features/modulos/components/recursos-modulo";

export const metadata: Metadata = { title: "Configurações" };

function Secao({ id, titulo, descricao, children }: { id: string; titulo: string; descricao: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} data-slot="card" className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="grid gap-1">
        <h2 id={id} className="text-base font-semibold">
          {titulo}
        </h2>
        <p className="text-sm text-muted-foreground">{descricao}</p>
      </div>
      {children}
    </section>
  );
}

export default function ConfiguracoesPage() {
  const modulo = getModulo("configuracoes");
  return (
    <div className="grid gap-6">
      <PageHeader title={modulo.titulo} description={modulo.descricao} />
      <Secao id="secao-tema" titulo="Aparência" descricao="A preferência fica salva neste navegador.">
        <ThemeSelector />
      </Secao>
      <Secao id="secao-conta" titulo="Conta e integração" descricao="Situação verificada no servidor a cada acesso.">
        <Suspense
          fallback={
            <div role="status" aria-live="polite" className="grid gap-2">
              <span className="sr-only">Verificando situação…</span>
              <Skeleton className="h-14 rounded-lg" />
              <Skeleton className="h-28 rounded-lg" />
            </div>
          }
        >
          <SituacaoIntegracao />
        </Suspense>
      </Secao>
      <RecursosModulo modulo={modulo} />
    </div>
  );
}
