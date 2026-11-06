import type { LucideIcon } from "lucide-react";

import { formatBRL, type Cents } from "@/lib/money";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  description,
  value,
  icon: Icon,
  tone,
  status,
}: {
  label: string;
  description: string;
  value: Cents | null;
  icon: LucideIcon;
  tone: "income" | "expense";
  status: "efetivado" | "previsto";
}) {
  return (
    <div data-slot="card" className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <dt className="text-sm font-medium">{label}</dt>
        <span
          className={cn(
            "flex size-8 items-center justify-center rounded-lg",
            tone === "income" ? "bg-income-soft text-income" : "bg-expense-soft text-expense",
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <dd className="grid gap-1">
        <span className="tabular text-2xl font-semibold tracking-tight">
          {value === null ? (
            <span className="text-base font-normal text-muted-foreground">Não informado pela API</span>
          ) : (
            formatBRL(value)
          )}
        </span>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <span
            className={cn(
              "rounded-full border px-1.5 py-0.5 font-medium uppercase tracking-wide",
              status === "efetivado" ? "border-primary/30 text-primary" : "border-border",
            )}
          >
            {status === "efetivado" ? "Efetivado" : "Previsto"}
          </span>
          {description}
        </span>
      </dd>
    </div>
  );
}
