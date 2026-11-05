import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

type Tone = "neutral" | "warning" | "danger" | "info";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  info: "bg-accent text-accent-foreground",
  warning: "bg-warning-soft text-warning",
  danger: "bg-expense-soft text-expense",
};

/** Estado de vazio, erro ou configuração ausente, com texto e ações explícitas. */
export function StatusPanel({
  icon: Icon,
  title,
  children,
  actions,
  tone = "neutral",
  role,
  headingLevel = 2,
  className,
}: {
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  tone?: Tone;
  role?: "alert" | "status";
  headingLevel?: 2 | 3;
  className?: string;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section
      role={role}
      className={cn(
        "flex flex-col items-start gap-4 rounded-xl border bg-card p-5 text-card-foreground sm:flex-row sm:p-6",
        className,
      )}
    >
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", toneClasses[tone])}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="grid min-w-0 gap-2">
        <Heading className="text-base font-semibold leading-tight">{title}</Heading>
        {children ? <div className="grid gap-2 text-sm text-muted-foreground">{children}</div> : null}
        {actions ? <div className="mt-2 flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </section>
  );
}
