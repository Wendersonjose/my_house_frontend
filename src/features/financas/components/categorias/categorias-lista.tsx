import { ArrowDownCircle, ArrowUpCircle, Tags } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";

import { TIPOS_CATEGORIA, type Categoria, type TipoCategoria } from "../../types";
import { CategoriaAcoes } from "./categoria-acoes";

const TITULO: Record<TipoCategoria, string> = { RECEITA: "Categorias de receita", DESPESA: "Categorias de despesa" };
const ICONE = { RECEITA: ArrowUpCircle, DESPESA: ArrowDownCircle } as const;

/** Categorias ativas agrupadas por tipo (a API lista apenas as ativas). */
export function CategoriasLista({ categorias }: { categorias: Categoria[] }) {
  if (categorias.length === 0) {
    return (
      <StatusPanel icon={Tags} title="Nenhuma categoria ativa" role="status">
        <p>Crie categorias de receita e de despesa para classificar os lançamentos da família.</p>
      </StatusPanel>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {TIPOS_CATEGORIA.map((tipo) => {
        const itens = categorias.filter((c) => c.tipo === tipo);
        const Icon = ICONE[tipo];
        return (
          <section key={tipo} aria-labelledby={`cat-${tipo}`} data-slot="card" className="rounded-xl border bg-card">
            <h2 id={`cat-${tipo}`} className="flex items-center gap-2 border-b px-4 py-3 text-sm font-semibold">
              <Icon className={tipo === "RECEITA" ? "size-4 text-income" : "size-4 text-expense"} aria-hidden="true" />
              {TITULO[tipo]}
              <span className="ml-auto text-xs font-normal text-muted-foreground">{itens.length}</span>
            </h2>
            {itens.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted-foreground">Nenhuma categoria deste tipo.</p>
            ) : (
              <ul className="divide-y">
                {itens.map((c) => (
                  <li key={c.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                    <span className="min-w-0 pt-1.5 text-sm font-medium wrap-anywhere">{c.nome}</span>
                    <CategoriaAcoes categoria={c} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
