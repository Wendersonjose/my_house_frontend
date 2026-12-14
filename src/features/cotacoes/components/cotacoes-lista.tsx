import Link from "next/link";
import { Eye, GitCompareArrows, Pencil, ReceiptText } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { Button } from "@/components/ui/button";
import { formatCivilDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

import { MAX_COMPARACAO } from "../regras";
import type { CotacaoResumo } from "../types";
import { SelecaoBadge } from "./badges";
import { SelecaoToggle } from "./selecao-toggle";

export const nomeFornecedor = (c: Pick<CotacaoResumo, "nomeFornecedor">) => c.nomeFornecedor ?? "Fornecedor sem nome";

export function SemCotacoes({ filtrado, editavel }: { filtrado: boolean; editavel: boolean }) {
  return (
    <StatusPanel icon={ReceiptText} title={filtrado ? "Nenhuma cotação encontrada" : "Nenhuma cotação cadastrada"} role="status" headingLevel={2}>
      <p>
        {filtrado
          ? "Nenhuma cotação corresponde aos filtros. Limpe os filtros para ver todas."
          : editavel
            ? "Cadastre as propostas recebidas dos fornecedores para comparar valores e itens."
            : "Esta manutenção foi encerrada sem cotações registradas."}
      </p>
    </StatusPanel>
  );
}

function Acoes({ c, manutencaoId, editavel }: { c: CotacaoResumo; manutencaoId: string; editavel: boolean }) {
  const href = `/manutencoes/${manutencaoId}/cotacoes/${c.id}`;
  const nome = nomeFornecedor(c);
  return (
    <div className="flex flex-wrap items-start gap-2">
      <Button asChild variant="outline" size="sm">
        <Link href={href} aria-label={`Ver detalhes e itens da cotação de ${nome}`}>
          <Eye aria-hidden="true" />
          Detalhes
        </Link>
      </Button>
      {editavel ? (
        <>
          <Button asChild variant="ghost" size="sm">
            <Link href={`${href}/editar`} aria-label={`Editar a cotação de ${nome}`}>
              <Pencil aria-hidden="true" />
              Editar
            </Link>
          </Button>
          <SelecaoToggle manutencaoId={manutencaoId} cotacaoId={c.id} fornecedor={nome} selecionada={c.selecionada} />
        </>
      ) : null}
    </div>
  );
}

/** Cartões até lg; tabela a partir de lg (sem rolagem lateral no celular). */
export function CotacoesLista({ lista, manutencaoId, editavel }: { lista: CotacaoResumo[]; manutencaoId: string; editavel: boolean }) {
  return (
    <section aria-labelledby="lista-cotacoes" className="grid gap-3">
      <h2 id="lista-cotacoes" className="sr-only">
        Lista de cotações
      </h2>
      <ul data-slot="card" className="divide-y rounded-xl border bg-card lg:hidden">
        {lista.map((c) => (
          <li key={c.id} className="grid gap-2 px-4 py-3">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <span className="font-medium wrap-anywhere">{nomeFornecedor(c)}</span>
              <span className="tabular shrink-0 font-semibold">{formatBRL(c.valorTotal)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <SelecaoBadge selecionada={c.selecionada} />
              <span className="tabular">{formatCivilDate(c.dataCotacao)}</span>
              <span className="wrap-anywhere">Orçamento {c.numeroOrcamento ?? "sem número"}</span>
            </div>
            <Acoes c={c} manutencaoId={manutencaoId} editavel={editavel} />
          </li>
        ))}
      </ul>

      <div data-slot="card" className="hidden overflow-x-auto rounded-xl border bg-card lg:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Cotações com fornecedor, número do orçamento, data, valor total e situação da seleção</caption>
          <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-medium">Fornecedor</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Orçamento</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Data</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Valor total</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Seleção</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((c) => (
              <tr key={c.id} className="border-t align-top first:border-t-0">
                <th scope="row" className="max-w-[16rem] px-3 py-2.5 text-left font-medium wrap-anywhere">
                  {nomeFornecedor(c)}
                </th>
                <td className="max-w-[10rem] px-3 py-2.5 wrap-anywhere">{c.numeroOrcamento ?? <span className="text-muted-foreground">—</span>}</td>
                <td className="tabular px-3 py-2.5 text-right">{formatCivilDate(c.dataCotacao)}</td>
                <td className="tabular px-3 py-2.5 text-right font-medium">{formatBRL(c.valorTotal)}</td>
                <td className="px-3 py-2.5">
                  <SelecaoBadge selecionada={c.selecionada} />
                </td>
                <td className="px-3 py-2.5">
                  <Acoes c={c} manutencaoId={manutencaoId} editavel={editavel} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Escolha das propostas a comparar (formulário GET, funciona sem
 * JavaScript). Lista única para não duplicar caixas entre celular e desktop.
 */
export function EscolherComparacao({ lista, manutencaoId }: { lista: CotacaoResumo[]; manutencaoId: string }) {
  if (lista.length < 2) return null;
  return (
    <form method="get" action={`/manutencoes/${manutencaoId}/cotacoes/comparar`} className="grid gap-3 rounded-xl border bg-card p-4" aria-labelledby="comparar-titulo">
      <fieldset className="grid gap-2">
        <legend id="comparar-titulo" className="mb-1 text-sm font-semibold">
          Comparar propostas
        </legend>
        <p className="text-xs text-muted-foreground">Escolha de 2 a {MAX_COMPARACAO} cotações para ver os itens lado a lado.</p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {lista.map((c) => (
            <label key={c.id} className="flex min-w-0 items-start gap-2 rounded-md p-1.5 text-sm hover:bg-muted/40">
              <input type="checkbox" name="c" value={c.id} className="mt-0.5 size-4 shrink-0 accent-primary" />
              <span className="min-w-0 wrap-anywhere">
                {nomeFornecedor(c)} · <span className="tabular">{formatBRL(c.valorTotal)}</span> · <span className="tabular">{formatCivilDate(c.dataCotacao)}</span>
                {c.selecionada ? " · selecionada" : ""}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <Button type="submit" size="sm" variant="outline">
          <GitCompareArrows aria-hidden="true" />
          Comparar escolhidas
        </Button>
      </div>
    </form>
  );
}
