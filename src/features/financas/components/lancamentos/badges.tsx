import { cn } from "@/lib/utils";

import { ROTULO_STATUS_LANCAMENTO, ROTULO_TIPO_CATEGORIA, type StatusLancamento, type TipoCategoria } from "../../types";

const STATUS_CLASS: Record<StatusLancamento, string> = {
  PREVISTO: "border-border text-muted-foreground",
  EFETIVADO: "border-primary/30 text-primary",
  CANCELADO: "border-border text-muted-foreground line-through decoration-1",
};

export function StatusBadge({ status }: { status: StatusLancamento }) {
  return (
    <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-xs font-medium", STATUS_CLASS[status])}>
      {ROTULO_STATUS_LANCAMENTO[status]}
    </span>
  );
}

export function TipoBadge({ tipo }: { tipo: TipoCategoria }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
        tipo === "RECEITA" ? "bg-income-soft text-income" : "bg-expense-soft text-expense",
      )}
    >
      {ROTULO_TIPO_CATEGORIA[tipo]}
    </span>
  );
}

export function VencidoBadge() {
  return <span className="inline-flex rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">Vencido</span>;
}
