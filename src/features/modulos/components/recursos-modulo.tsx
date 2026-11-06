import { CircleCheck, CircleDashed, Lock } from "lucide-react";

import { cn } from "@/lib/utils";

import { ROTULO_STATUS, type Modulo, type StatusRecurso } from "../catalogo";

const ICONE: Record<StatusRecurso, typeof CircleCheck> = {
  disponivel: CircleCheck,
  "proxima-entrega": CircleDashed,
  bloqueado: Lock,
};

const TOM: Record<StatusRecurso, string> = {
  disponivel: "bg-income-soft text-income",
  "proxima-entrega": "bg-muted text-muted-foreground",
  bloqueado: "bg-warning-soft text-warning",
};

export function StatusBadge({ status }: { status: StatusRecurso }) {
  const Icon = ICONE[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", TOM[status])}>
      <Icon className="size-3.5" aria-hidden="true" />
      {ROTULO_STATUS[status]}
    </span>
  );
}

/**
 * Lista informativa dos recursos do módulo e da situação de cada um.
 * Não contém ações: recursos sem interface não aparecem como botões.
 */
export function RecursosModulo({ modulo }: { modulo: Modulo }) {
  return (
    <section aria-labelledby={`recursos-${modulo.id}`} className="grid gap-3">
      <h2 id={`recursos-${modulo.id}`} className="text-base font-semibold">
        Recursos do módulo
      </h2>
      <ul data-slot="card" className="divide-y rounded-xl border bg-card">
        {modulo.recursos.map((r) => (
          <li key={r.nome} className="grid grid-cols-[minmax(0,1fr)] gap-2 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-4">
            <div className="grid min-w-0 gap-1">
              <p className="text-sm font-medium">{r.nome}</p>
              {r.endpoint ? (
                <p className="wrap-anywhere font-mono text-xs text-muted-foreground">
                  <span className="sr-only">Rota da API: </span>
                  {r.endpoint}
                </p>
              ) : null}
              {r.motivo ? <p className="text-xs text-muted-foreground">{r.motivo}</p> : null}
            </div>
            <div className="flex items-center gap-2 sm:justify-end">
              <StatusBadge status={r.status} />
              {r.status === "proxima-entrega" && r.entrega ? (
                <span className="text-xs text-muted-foreground">Entrega {r.entrega}</span>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
