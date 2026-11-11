import Link from "next/link";
import { Filter, Info } from "lucide-react";

import { selectClass } from "@/components/forms/styles";
import { Button } from "@/components/ui/button";
import { formatCompetencia, shiftCompetencia, type Competencia } from "@/lib/dates";

import type { FiltrosLancamentos } from "../../lancamentos";
import {
  ROTULO_STATUS_LANCAMENTO,
  ROTULO_TIPO_CATEGORIA,
  STATUS_LANCAMENTO,
  TIPOS_CATEGORIA,
  type ImovelResumo,
} from "../../types";

/**
 * Formulário GET (funciona sem JavaScript). Competência e imóvel são
 * filtros da API; tipo e situação são aplicados nesta página sobre a lista
 * recebida, e isso fica indicado na interface.
 */
export function LancamentoFiltros({
  filtros,
  competenciaAtual,
  imoveis,
}: {
  filtros: FiltrosLancamentos;
  competenciaAtual: Competencia;
  /** null = não foi possível consultar os imóveis autorizados. */
  imoveis: ImovelResumo[] | null;
}) {
  const base = filtros.mes ?? competenciaAtual;
  const meses = Array.from({ length: 25 }, (_, i) => shiftCompetencia(base, 12 - i));

  return (
    <form method="get" action="/financas/lancamentos" className="grid gap-3 rounded-xl border bg-card p-4" aria-label="Filtros de lançamentos">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="grid gap-1.5">
          <label htmlFor="filtro-mes" className="text-sm font-medium">
            Competência <span className="text-xs font-normal text-muted-foreground">(API)</span>
          </label>
          <select id="filtro-mes" name="mes" defaultValue={filtros.mes ?? "todas"} className={selectClass}>
            <option value="todas">Todas as competências</option>
            {meses.map((m) => (
              <option key={m} value={m}>
                {formatCompetencia(m)}
                {m === competenciaAtual ? " (atual)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="filtro-imovel" className="text-sm font-medium">
            Imóvel <span className="text-xs font-normal text-muted-foreground">(API)</span>
          </label>
          <select
            id="filtro-imovel"
            name="imovel"
            defaultValue={filtros.imovelId === null ? "" : String(filtros.imovelId)}
            disabled={imoveis === null}
            aria-describedby={imoveis === null ? "filtro-imovel-dica" : undefined}
            className={selectClass}
          >
            <option value="">Todos os imóveis</option>
            {(imoveis ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.descricao}
              </option>
            ))}
          </select>
          {imoveis === null ? (
            <p id="filtro-imovel-dica" className="text-xs text-muted-foreground">
              Não foi possível consultar os imóveis autorizados.
            </p>
          ) : null}
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="filtro-tipo" className="text-sm font-medium">
            Tipo <span className="text-xs font-normal text-muted-foreground">(nesta página)</span>
          </label>
          <select id="filtro-tipo" name="tipo" defaultValue={filtros.tipo ?? ""} className={selectClass}>
            <option value="">Receitas e despesas</option>
            {TIPOS_CATEGORIA.map((t) => (
              <option key={t} value={t}>
                {ROTULO_TIPO_CATEGORIA[t]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="filtro-status" className="text-sm font-medium">
            Situação <span className="text-xs font-normal text-muted-foreground">(nesta página)</span>
          </label>
          <select id="filtro-status" name="status" defaultValue={filtros.status ?? ""} className={selectClass}>
            <option value="">Todas</option>
            {STATUS_LANCAMENTO.map((s) => (
              <option key={s} value={s}>
                {ROTULO_STATUS_LANCAMENTO[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" className="h-9">
          <Filter aria-hidden="true" />
          Aplicar filtros
        </Button>
        <Button asChild variant="ghost" size="sm" className="h-9">
          <Link href="/financas/lancamentos">Limpar</Link>
        </Button>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Info className="size-3.5" aria-hidden="true" />
          Competência e imóvel são consultados na API; tipo e situação filtram a lista já carregada.
        </p>
      </div>
    </form>
  );
}
