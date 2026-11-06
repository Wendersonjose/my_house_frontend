import { CircleCheck, Info, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

type Tone = "success" | "info" | "error";

const STYLE: Record<Tone, { icon: typeof Info; className: string; role: "status" | "alert" }> = {
  success: { icon: CircleCheck, className: "border-income/30 bg-income-soft text-foreground [&>svg]:text-income", role: "status" },
  info: { icon: Info, className: "border-border bg-muted/60 text-foreground [&>svg]:text-muted-foreground", role: "status" },
  error: { icon: TriangleAlert, className: "border-destructive/30 bg-expense-soft text-foreground [&>svg]:text-destructive", role: "alert" },
};

/** Aviso curto em linha (feedback após uma operação ou observação de contexto). */
export function Notice({ tone = "info", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  const { icon: Icon, className: toneClass, role } = STYLE[tone];
  return (
    <div role={role} className={cn("flex items-start gap-2 rounded-lg border px-3 py-2 text-sm", toneClass, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
