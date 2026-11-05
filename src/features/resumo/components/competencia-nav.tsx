import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatCompetencia, shiftCompetencia, type Competencia } from "@/lib/dates";

/**
 * Navegação entre competências. Funciona sem JavaScript: links para mês
 * anterior/seguinte e um formulário GET com seletor nativo (acessível por teclado).
 */
export function CompetenciaNav({
  selecionada,
  atual,
  opcoes,
}: {
  selecionada: Competencia;
  atual: Competencia;
  opcoes: Competencia[];
}) {
  const anterior = shiftCompetencia(selecionada, -1);
  const seguinte = shiftCompetencia(selecionada, 1);

  return (
    <nav aria-label="Competência" className="flex flex-wrap items-center gap-2">
      <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
        <Button asChild variant="outline" size="icon" className="size-9 shrink-0">
          <Link href={`/painel?competencia=${anterior}`} aria-label={`Competência anterior: ${formatCompetencia(anterior)}`}>
            <ChevronLeft aria-hidden="true" />
          </Link>
        </Button>

        <form action="/painel" method="get" className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
          <label htmlFor="competencia" className="sr-only">
            Escolher competência
          </label>
          <select
            id="competencia"
            name="competencia"
            defaultValue={selecionada}
            className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm shadow-xs sm:w-52 sm:flex-none"
          >
            {opcoes.map((c) => (
              <option key={c} value={c}>
                {formatCompetencia(c)}
                {c === atual ? " (atual)" : ""}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary" size="sm" className="h-9">
            Ver
          </Button>
        </form>

        <Button asChild variant="outline" size="icon" className="size-9 shrink-0">
          <Link href={`/painel?competencia=${seguinte}`} aria-label={`Próxima competência: ${formatCompetencia(seguinte)}`}>
            <ChevronRight aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {selecionada !== atual ? (
        <Button asChild variant="ghost" size="sm" className="h-9">
          <Link href={`/painel?competencia=${atual}`}>
            <CalendarDays aria-hidden="true" />
            Mês atual
          </Link>
        </Button>
      ) : null}
    </nav>
  );
}
