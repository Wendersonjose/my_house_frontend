import Link from "next/link";
import { ArrowLeftRight, Landmark, Tags } from "lucide-react";

import { cn } from "@/lib/utils";

const ITENS = [
  { id: "lancamentos", href: "/financas/lancamentos", label: "Lançamentos", icon: ArrowLeftRight },
  { id: "contas", href: "/financas/contas", label: "Contas", icon: Landmark },
  { id: "categorias", href: "/financas/categorias", label: "Categorias", icon: Tags },
] as const;

export type SecaoFinancas = (typeof ITENS)[number]["id"];

/**
 * Navegação entre as seções de Finanças. Em telas estreitas vira um
 * controle segmentado de três colunas (sem ícones), para que a seção atual
 * fique sempre visível, sem rolagem horizontal.
 */
export function FinancasNav({ atual }: { atual?: SecaoFinancas }) {
  return (
    <nav aria-label="Seções de finanças">
      <ul className="grid grid-cols-3 gap-1 sm:flex sm:flex-wrap">
        {ITENS.map(({ id, href, label, icon: Icon }) => (
          <li key={id} className="min-w-0">
            <Link
              href={href}
              aria-current={atual === id ? "page" : undefined}
              className={cn(
                "flex h-9 items-center justify-center gap-2 rounded-lg border px-1 text-xs font-medium transition-colors sm:px-3 sm:text-sm",
                atual === id
                  ? "border-primary/40 bg-accent text-accent-foreground"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="hidden size-4 shrink-0 sm:block" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
