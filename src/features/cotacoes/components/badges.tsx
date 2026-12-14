import { CircleCheck, CircleDashed } from "lucide-react";

import { cn } from "@/lib/utils";

const base = "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium";

/** Situação da seleção com texto + ícone (nunca só a cor). Selecionada ≠ paga ou contratada. */
export function SelecaoBadge({ selecionada }: { selecionada: boolean }) {
  return selecionada ? (
    <span className={cn(base, "border-green-300 bg-green-50 text-green-900 dark:border-green-700 dark:bg-green-950 dark:text-green-100")}>
      <CircleCheck className="size-3" aria-hidden="true" />
      Selecionada
    </span>
  ) : (
    <span className={cn(base, "border-zinc-300 bg-transparent text-zinc-700 dark:border-zinc-600 dark:text-zinc-200")}>
      <CircleDashed className="size-3" aria-hidden="true" />
      Não selecionada
    </span>
  );
}
