import { ArrowDownToLine, Info, Minus } from "lucide-react";

import { formatCivilDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { formatQuantidadeBR } from "@/lib/quantidade";
import { cn } from "@/lib/utils";

import { montarComparacao, type CelulaComparacao, type MotivoSemComparacao } from "../regras";
import type { Cotacao } from "../types";
import { SelecaoBadge } from "./badges";
import { nomeFornecedor } from "./cotacoes-lista";

const TEXTO_MOTIVO: Record<MotivoSemComparacao, string> = {
  "uma-proposta": "só em uma proposta",
  "itens-repetidos": "itens repetidos, sem comparação de valor",
  "marcas-diferentes": "marcas diferentes, sem comparação de valor",
};

function Celula({ celula, comparavel }: { celula: CelulaComparacao; comparavel: boolean }) {
  if (celula.itens.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Minus className="size-3" aria-hidden="true" />
        Não consta nesta proposta
      </span>
    );
  }
  return (
    <div className="grid gap-2">
      {celula.itens.map((i) => (
        <div key={i.id} className="grid gap-0.5">
          <span className="tabular">
            {formatQuantidadeBR(i.quantidade)} {i.unidade} × {formatBRL(i.valorUnitario)}
          </span>
          <span className="tabular font-medium">Subtotal {formatBRL(i.subtotal)}</span>
          {i.marca ? <span className="text-xs text-muted-foreground wrap-anywhere">Marca {i.marca}</span> : null}
        </div>
      ))}
      {comparavel && celula.diferencaUnitario !== null ? (
        celula.diferencaUnitario === BigInt(0) ? (
          <span className="inline-flex w-fit items-center gap-1 rounded-full border border-green-300 bg-green-50 px-2 py-0.5 text-xs font-medium text-green-900 dark:border-green-700 dark:bg-green-950 dark:text-green-100">
            <ArrowDownToLine className="size-3" aria-hidden="true" />
            Menor valor unitário
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">{`+${formatBRL(celula.diferencaUnitario)} por unidade em relação ao menor`}</span>
        )
      ) : null}
      {comparavel && celula.diferencaUnitario === null && celula.itens.length === 1 ? (
        <span className="text-xs text-muted-foreground">Marca diferente das demais: sem comparação de valor.</span>
      ) : null}
      {celula.itens.length > 1 ? <span className="text-xs text-muted-foreground">Mais de um item com esta descrição: sem comparação automática.</span> : null}
    </div>
  );
}

/**
 * Comparação lado a lado. Itens só são comparados quando descrição,
 * unidade e marca são idênticas (ignorando maiúsculas e espaços; item sem
 * marca só se compara com outro sem marca). A tela não indica
 * "melhor proposta": escopos, marcas e materiais podem ser diferentes.
 */
export function ComparacaoCotacoes({ cotacoes }: { cotacoes: Cotacao[] }) {
  const linhas = montarComparacao(cotacoes);
  const comparaveis = linhas.filter((l) => l.comparavel).length;
  return (
    <div className="grid gap-4">
      <p className="flex items-start gap-1.5 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          A comparação não aponta uma melhor proposta: o menor total pode ter escopo, marca ou material diferentes. Diferenças de valor só
          aparecem para itens com descrição, unidade e marca idênticas ({comparaveis} {comparaveis === 1 ? "item comparável" : "itens comparáveis"});
          item sem marca só é comparado com outro sem marca. Confira a especificação.
        </span>
      </p>

      <div data-slot="card" className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[36rem] text-sm">
          <caption className="sr-only">Comparação das propostas escolhidas, com dados gerais e itens lado a lado</caption>
          <thead className="border-b bg-muted/50 text-left align-top">
            <tr>
              <th scope="col" className="w-48 px-3 py-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Proposta
              </th>
              {cotacoes.map((c) => (
                <th key={c.id} scope="col" className="min-w-44 px-3 py-2.5 font-semibold wrap-anywhere">
                  {nomeFornecedor(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="align-top">
            <tr className="border-t">
              <th scope="row" className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">
                Data da cotação
              </th>
              {cotacoes.map((c) => (
                <td key={c.id} className="tabular px-3 py-2.5">
                  {formatCivilDate(c.dataCotacao)}
                </td>
              ))}
            </tr>
            <tr className="border-t">
              <th scope="row" className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">
                Seleção
              </th>
              {cotacoes.map((c) => (
                <td key={c.id} className="px-3 py-2.5">
                  <SelecaoBadge selecionada={c.selecionada} />
                </td>
              ))}
            </tr>
            <tr className="border-t">
              <th scope="row" className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">
                Valor total (API)
              </th>
              {cotacoes.map((c) => (
                <td key={c.id} className="tabular px-3 py-2.5 font-semibold">
                  {formatBRL(c.valorTotal)}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {c.itens.length} {c.itens.length === 1 ? "item" : "itens"}
                  </span>
                </td>
              ))}
            </tr>
            <tr className="border-t">
              <th scope="row" className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">
                Observações
              </th>
              {cotacoes.map((c) => (
                <td key={c.id} className="px-3 py-2.5 text-xs whitespace-pre-wrap wrap-anywhere">
                  {c.observacao ?? <span className="text-muted-foreground">—</span>}
                </td>
              ))}
            </tr>
          </tbody>
          <tbody className="align-top">
            <tr className="border-t bg-muted/50">
              <th scope="colgroup" colSpan={cotacoes.length + 1} className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Itens
              </th>
            </tr>
            {linhas.length === 0 ? (
              <tr className="border-t">
                <td colSpan={cotacoes.length + 1} className="px-3 py-3 text-muted-foreground">
                  Nenhuma das propostas escolhidas tem itens.
                </td>
              </tr>
            ) : (
              linhas.map((l) => (
                <tr key={l.chave} className={cn("border-t", l.comparavel && "bg-primary/[0.03]")}>
                  <th scope="row" className="px-3 py-2.5 text-left font-medium wrap-anywhere">
                    {l.descricao}
                    <span className="block text-xs font-normal text-muted-foreground">
                      Unidade {l.unidade}
                      {l.comparavel ? " · comparável" : l.motivo ? ` · ${TEXTO_MOTIVO[l.motivo]}` : ""}
                    </span>
                  </th>
                  {l.celulas.map((celula, i) => (
                    <td key={cotacoes[i].id} className="px-3 py-2.5">
                      <Celula celula={celula} comparavel={l.comparavel} />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
