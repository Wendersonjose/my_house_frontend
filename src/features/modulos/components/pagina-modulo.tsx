import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";

import { getModulo, type ModuloId } from "../catalogo";
import { ContextoModulo } from "./contexto-modulo";
import { RecursosModulo } from "./recursos-modulo";

/**
 * Página de um módulo ainda sem interface de dados: mostra o contexto de
 * acesso e a situação de cada recurso, sem ações simuladas.
 */
export function PaginaModulo({ id }: { id: ModuloId }) {
  const modulo = getModulo(id);
  return (
    <div className="grid gap-6">
      <PageHeader title={modulo.titulo} description={modulo.descricao} />
      <Suspense
        fallback={
          <div role="status" aria-live="polite">
            <span className="sr-only">Verificando acesso…</span>
            <Skeleton className="h-12 rounded-lg" />
          </div>
        }
      >
        <ContextoModulo modulo={modulo} />
      </Suspense>
      <RecursosModulo modulo={modulo} />
    </div>
  );
}
