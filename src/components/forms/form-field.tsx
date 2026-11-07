import { Label } from "@/components/ui/label";

/**
 * Atributos de acessibilidade para um controle de formulário: liga o campo à
 * dica e à mensagem de erro e marca `aria-invalid` quando houver erro.
 */
export function fieldA11y(id: string, { hint, error }: { hint?: React.ReactNode; error?: string | null }) {
  const describedBy = [hint ? `${id}-dica` : null, error ? `${id}-erro` : null].filter(Boolean).join(" ");
  return {
    id,
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": describedBy || undefined,
  };
}

/**
 * Campo com rótulo, dica e erro. O controle filho deve receber
 * `{...fieldA11y(id, { hint, error })}`. Funciona com formulários nativos
 * (Server Actions) e com React Hook Form nas próximas entregas.
 */
export function FormField({
  id,
  label,
  hint,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  hint?: React.ReactNode;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>
        {label}
        {required ? (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (obrigatório)</span> : null}
      </Label>
      {children}
      {hint ? (
        <p id={`${id}-dica`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-erro`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
