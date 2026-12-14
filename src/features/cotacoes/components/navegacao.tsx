import Link from "next/link";
import { ClipboardList, ReceiptText } from "lucide-react";

import { StatusManutencaoBadge } from "@/features/manutencoes/components/badges";
import type { Manutencao } from "@/features/manutencoes/types";
import { cn } from "@/lib/utils";

/**
 * Abas do detalhe da manutenção. São links (cada aba é uma rota própria,
 * renderizada no servidor); a aba ativa é marcada com aria-current.
 */
export function AbasManutencao({ id, ativa }: { id: string; ativa: "detalhes" | "cotacoes" }) {
  const abas = [
    { chave: "detalhes", href: `/manutencoes/${id}`, rotulo: "Detalhes", icon: ClipboardList },
    { chave: "cotacoes", href: `/manutencoes/${id}/cotacoes`, rotulo: "Cotações", icon: ReceiptText },
  ] as const;
  return (
    <nav aria-label="Seções da manutenção" className="flex gap-1 border-b">
      {abas.map(({ chave, href, rotulo, icon: Icon }) => (
        <Link
          key={chave}
          href={href}
          aria-current={ativa === chave ? "page" : undefined}
          className={cn(
            "-mb-px flex h-10 items-center gap-1.5 border-b-2 px-3 text-sm transition-colors",
            ativa === chave ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
          {rotulo}
        </Link>
      ))}
    </nav>
  );
}

/** Identificação curta da manutenção no topo das telas de cotação. */
export function ContextoManutencao({ m }: { m: Pick<Manutencao, "titulo" | "status"> }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">Manutenção:</span>
      <span className="min-w-0 font-medium wrap-anywhere">{m.titulo}</span>
      <StatusManutencaoBadge status={m.status} />
    </div>
  );
}
