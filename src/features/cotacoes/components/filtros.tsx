import Link from "next/link";
import { Filter } from "lucide-react";

import { selectClass } from "@/components/forms/styles";
import { Button } from "@/components/ui/button";

import { ORDENACOES_COTACAO, ROTULO_ORDENACAO_COTACAO, ROTULO_SITUACAO_FILTRO, SITUACOES_FILTRO, type FiltrosCotacao } from "../regras";

function Campo({ id, rotulo, children }: { id: string; rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {rotulo}
      </label>
      {children}
    </div>
  );
}

/** Formulário GET (funciona sem JavaScript). Filtra e ordena nesta página; nada é enviado à API. */
export function FiltrosCotacoes({ manutencaoId, filtros: f, fornecedores }: { manutencaoId: string; filtros: FiltrosCotacao; fornecedores: { id: string; nome: string }[] }) {
  const acao = `/manutencoes/${manutencaoId}/cotacoes`;
  return (
    <form method="get" action={acao} role="search" aria-label="Filtros de cotações" className="grid gap-3 rounded-xl border bg-card p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Campo id="c-fornecedor" rotulo="Fornecedor">
          <select id="c-fornecedor" name="fornecedor" defaultValue={f.fornecedor} className={selectClass}>
            <option value="">Todos os fornecedores</option>
            {fornecedores.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="c-situacao" rotulo="Seleção">
          <select id="c-situacao" name="situacao" defaultValue={f.situacao} className={selectClass}>
            {SITUACOES_FILTRO.map((s) => (
              <option key={s} value={s}>
                {ROTULO_SITUACAO_FILTRO[s]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="c-ordem" rotulo="Ordenar por">
          <select id="c-ordem" name="ordem" defaultValue={f.ordem} className={selectClass}>
            {ORDENACOES_COTACAO.map((o) => (
              <option key={o} value={o}>
                {ROTULO_ORDENACAO_COTACAO[o]}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" className="h-9">
          <Filter aria-hidden="true" />
          Aplicar
        </Button>
        <Button asChild variant="ghost" size="sm" className="h-9">
          <Link href={acao}>Limpar filtros</Link>
        </Button>
      </div>
    </form>
  );
}
