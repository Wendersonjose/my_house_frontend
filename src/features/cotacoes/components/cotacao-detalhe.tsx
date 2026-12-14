import { ListPlus } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { formatCivilDate, formatInstant } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { formatQuantidadeBR } from "@/lib/quantidade";

import { itensOrdenados, podeExcluirItem } from "../regras";
import type { Cotacao } from "../types";
import { SelecaoBadge } from "./badges";
import { nomeFornecedor } from "./cotacoes-lista";
import { ExcluirItem } from "./excluir-item";
import { ItemDialog } from "./item-dialog";

function Item({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm wrap-anywhere">{children ?? <span className="text-muted-foreground">Não informado</span>}</dd>
    </div>
  );
}

/** Dados gerais da cotação. O total é o calculado pela API. */
export function CotacaoCabecalho({ c }: { c: Cotacao }) {
  return (
    <section aria-labelledby="cot-dados" data-slot="card" className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 justify-items-start gap-1">
          <h2 id="cot-dados" className="text-lg font-semibold wrap-anywhere">
            {nomeFornecedor(c)}
          </h2>
          <SelecaoBadge selecionada={c.selecionada} />
        </div>
        <div className="grid text-right">
          <span className="text-xs text-muted-foreground">Valor total</span>
          <span className="tabular text-2xl font-semibold tracking-tight">{formatBRL(c.valorTotal)}</span>
        </div>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Item rotulo="Número do orçamento">{c.numeroOrcamento}</Item>
        <Item rotulo="Data da cotação">{formatCivilDate(c.dataCotacao)}</Item>
        <Item rotulo="Cadastrada em">{formatInstant(c.criadoEm)}</Item>
        <Item rotulo="Última atualização">{formatInstant(c.atualizadoEm)}</Item>
        <div className="sm:col-span-2 lg:col-span-4">
          <Item rotulo="Observações">{c.observacao ? <span className="whitespace-pre-wrap">{c.observacao}</span> : null}</Item>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">Uma cotação selecionada é uma proposta escolhida, não um pagamento, compra efetivada ou contrato.</p>
    </section>
  );
}

/**
 * Itens da cotação: cartões até md, tabela a partir de md. Subtotal e total
 * são os devolvidos pela API. Em manutenção finalizada, somente leitura.
 */
export function CotacaoItensTabela({ c, editavel }: { c: Cotacao; editavel: boolean }) {
  const itens = itensOrdenados(c.itens);
  const bloqueado = !podeExcluirItem(c);
  const acoes = (i: (typeof itens)[number], local: "cartao" | "tabela") => (
    <div className="flex flex-wrap items-start gap-1">
      <ItemDialog manutencaoId={c.manutencaoId} cotacaoId={c.id} item={i} />
      <ExcluirItem manutencaoId={c.manutencaoId} cotacaoId={c.id} itemId={i.id} descricao={i.descricao} bloqueado={bloqueado} local={local} />
    </div>
  );

  return (
    <section aria-labelledby="cot-itens" className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="cot-itens" className="text-base font-semibold">
          Itens ({itens.length})
        </h2>
        {editavel ? <ItemDialog manutencaoId={c.manutencaoId} cotacaoId={c.id} item={null} /> : null}
      </div>

      {itens.length === 0 ? (
        <StatusPanel icon={ListPlus} title="Nenhum item nesta cotação" role="status" headingLevel={3}>
          <p>
            {editavel
              ? "Adicione os materiais e serviços da proposta. Uma cotação sem itens não pode ser selecionada."
              : "Esta cotação não tem itens registrados."}
          </p>
        </StatusPanel>
      ) : (
        <>
          <ul data-slot="card" className="divide-y rounded-xl border bg-card lg:hidden">
            {itens.map((i) => (
              <li key={i.id} className="grid gap-1.5 px-4 py-3">
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <span className="font-medium wrap-anywhere">{i.descricao}</span>
                  <span className="tabular shrink-0 font-semibold">{formatBRL(i.subtotal)}</span>
                </div>
                <p className="text-xs text-muted-foreground wrap-anywhere">
                  <span className="tabular">
                    {formatQuantidadeBR(i.quantidade)} {i.unidade} × {formatBRL(i.valorUnitario)}
                  </span>
                  {i.marca ? ` · Marca ${i.marca}` : ""}
                </p>
                {editavel ? acoes(i, "cartao") : null}
              </li>
            ))}
            <li className="flex justify-between gap-2 bg-muted/40 px-4 py-3 text-sm font-semibold">
              <span>Total (API)</span>
              <span className="tabular">{formatBRL(c.valorTotal)}</span>
            </li>
          </ul>

          <div data-slot="card" className="hidden overflow-x-auto rounded-xl border bg-card lg:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Itens da cotação com marca, unidade, quantidade, valor unitário e subtotal</caption>
              <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2.5 font-medium">Descrição</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Marca</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Unidade</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Quantidade</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Valor unitário</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Subtotal</th>
                  {editavel ? <th scope="col" className="px-3 py-2.5 font-medium">Ações</th> : null}
                </tr>
              </thead>
              <tbody>
                {itens.map((i) => (
                  <tr key={i.id} className="border-t align-top first:border-t-0">
                    <th scope="row" className="max-w-[18rem] px-3 py-2.5 text-left font-medium wrap-anywhere">
                      {i.descricao}
                    </th>
                    <td className="max-w-[10rem] px-3 py-2.5 wrap-anywhere">{i.marca ?? <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-3 py-2.5 wrap-anywhere">{i.unidade}</td>
                    <td className="tabular px-3 py-2.5 text-right">{formatQuantidadeBR(i.quantidade)}</td>
                    <td className="tabular px-3 py-2.5 text-right">{formatBRL(i.valorUnitario)}</td>
                    <td className="tabular px-3 py-2.5 text-right font-medium">{formatBRL(i.subtotal)}</td>
                    {editavel ? <td className="px-3 py-2">{acoes(i, "tabela")}</td> : null}
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-muted/40">
                <tr>
                  <th scope="row" colSpan={5} className="px-3 py-2.5 text-right font-semibold">
                    Total da cotação (calculado pela API)
                  </th>
                  <td className="tabular px-3 py-2.5 text-right font-semibold">{formatBRL(c.valorTotal)}</td>
                  {editavel ? <td /> : null}
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
