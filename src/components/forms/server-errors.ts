import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

/**
 * Aplica erros por campo vindos da Server Action (validação do schema no
 * servidor ou `erros[].campo` da API) ao React Hook Form. Campos que o
 * formulário não conhece são ignorados; a mensagem geral continua visível.
 */
export function applyServerFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors: Record<string, string>,
  known: readonly Path<T>[],
): number {
  let applied = 0;
  for (const [campo, mensagem] of Object.entries(fieldErrors)) {
    if ((known as readonly string[]).includes(campo)) {
      setError(campo as Path<T>, { type: "server", message: mensagem });
      applied += 1;
    }
  }
  return applied;
}
