import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeftRight, ChevronRight, Landmark, Tags } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FinancasNav } from "@/features/financas/components/financas-nav";
import { getModulo } from "@/features/modulos/catalogo";
import { ContextoModulo } from "@/features/modulos/components/contexto-modulo";
import { RecursosModulo } from "@/features/modulos/components/recursos-modulo";

export const metadata: Metadata = { title: "Finanças" };

const SECOES = [
  {
    href: "/financas/lancamentos",
    titulo: "Lançamentos",
    descricao: "Receitas e despesas por competência, com vencimento, situação e autoria.",
    icon: ArrowLeftRight,
  },
  { href: "/financas/contas", titulo: "Contas", descricao: "Contas e carteiras da família, com saldo inicial.", icon: Landmark },
  { href: "/financas/categorias", titulo: "Categorias", descricao: "Classificação de receitas e despesas.", icon: Tags },
] as const;

export default function FinancasPage() {
  const modulo = getModulo("financas");
  return (
    <div className="grid gap-6">
      <PageHeader title={modulo.titulo} description={modulo.descricao} />
      <FinancasNav />
      <Suspense fallback={<Skeleton className="h-12 rounded-lg" />}>
        <ContextoModulo modulo={modulo} />
      </Suspense>
      <ul className="grid gap-3 md:grid-cols-3">
        {SECOES.map(({ href, titulo, descricao, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              data-slot="card"
              className="flex h-full items-start gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="grid min-w-0 gap-1">
                <span className="font-medium">{titulo}</span>
                <span className="text-sm text-muted-foreground">{descricao}</span>
              </span>
              <ChevronRight className="ml-auto size-4 shrink-0 self-center text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <RecursosModulo modulo={modulo} />
    </div>
  );
}
