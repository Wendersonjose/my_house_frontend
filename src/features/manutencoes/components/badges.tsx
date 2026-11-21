import { AlarmClock, ArrowDown, ArrowUp, Ban, CircleCheck, CircleDashed, Hammer, Minus, Pause, ReceiptText, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

import { ROTULO_PRIORIDADE, ROTULO_STATUS_MANUTENCAO, type PrioridadeManutencao, type StatusManutencao } from "../types";

/**
 * Badges com texto + ícone (a informação nunca depende só da cor) e pares
 * de cor com contraste nos temas claro e escuro.
 */

const base = "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium";

const STATUS: Record<StatusManutencao, { cls: string; icon: typeof Hammer }> = {
  PLANEJADA: { cls: "border-zinc-300 bg-zinc-100 text-zinc-800 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100", icon: CircleDashed },
  EM_COTACAO: { cls: "border-yellow-300 bg-yellow-50 text-yellow-900 dark:border-yellow-700 dark:bg-yellow-950 dark:text-yellow-100", icon: ReceiptText },
  AGUARDANDO: { cls: "border-orange-300 bg-orange-50 text-orange-900 dark:border-orange-700 dark:bg-orange-950 dark:text-orange-100", icon: Pause },
  EM_EXECUCAO: { cls: "border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-100", icon: Hammer },
  CONCLUIDA: { cls: "border-green-300 bg-green-50 text-green-900 dark:border-green-700 dark:bg-green-950 dark:text-green-100", icon: CircleCheck },
  CANCELADA: { cls: "border-red-300 bg-red-50 text-red-900 dark:border-red-700 dark:bg-red-950 dark:text-red-100", icon: Ban },
};

const PRIORIDADE: Record<PrioridadeManutencao, { cls: string; icon: typeof Hammer }> = {
  BAIXA: { cls: "border-zinc-300 bg-transparent text-zinc-700 dark:border-zinc-600 dark:text-zinc-200", icon: ArrowDown },
  MEDIA: { cls: "border-blue-300 bg-transparent text-blue-800 dark:border-blue-700 dark:text-blue-200", icon: Minus },
  ALTA: { cls: "border-orange-300 bg-transparent text-orange-800 dark:border-orange-700 dark:text-orange-200", icon: ArrowUp },
  URGENTE: { cls: "border-red-400 bg-red-50 text-red-800 dark:border-red-700 dark:bg-red-950 dark:text-red-200", icon: TriangleAlert },
};

export function StatusManutencaoBadge({ status }: { status: StatusManutencao }) {
  const { cls, icon: Icon } = STATUS[status];
  return (
    <span className={cn(base, cls)}>
      <Icon className="size-3" aria-hidden="true" />
      {ROTULO_STATUS_MANUTENCAO[status]}
    </span>
  );
}

export function PrioridadeBadge({ prioridade }: { prioridade: PrioridadeManutencao }) {
  const { cls, icon: Icon } = PRIORIDADE[prioridade];
  return (
    <span className={cn(base, cls)}>
      <Icon className="size-3" aria-hidden="true" />
      <span className="sr-only">Prioridade </span>
      {ROTULO_PRIORIDADE[prioridade]}
    </span>
  );
}

export function AtrasadaBadge() {
  return (
    <span className={cn(base, "border-warning/50 bg-warning-soft text-warning")}>
      <AlarmClock className="size-3" aria-hidden="true" />
      Atrasada
    </span>
  );
}
