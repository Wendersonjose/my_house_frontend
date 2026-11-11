import Link from "next/link";
import { ArrowLeftRight, Landmark, Tags } from "lucide-react";

import { cn } from "@/lib/utils";

const ITENS = [
  { id: "lancamentos", href: "/financas/lancamentos", label: "Lançamentos", icon: ArrowLeftRight },
  { id: "contas", href: "/financas/contas", label: "Contas", icon: Landmark },
  { id: "categorias", href: "/financas/categorias", label: "Categorias", icon: Tags },
] as const;

export type SecaoFinancas = (typeof ITENS)[number]["id"];

/** Navegação entre as seções de Finanças. */
export function FinancasNav({ atual }: { atual?: SecaoFinancas }) {
  return (
    <nav aria-label="Seções de finanças" className="-mx-1 overflow-x-auto">
      <ul className="flex min-w-max gap-1 px-1">
        {ITENS.map(({ id, href, label, icon: Icon }) => (
          <li key={id}>
            <Link
              href={href}
              aria-current={atual === id ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                atual === id
                  ? "border-primary/40 bg-accent text-accent-foreground"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
