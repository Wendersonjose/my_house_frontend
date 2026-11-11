import { Landmark } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { formatCivilDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

import { ROTULO_TIPO_CONTA, type Conta } from "../../types";

/**
 * Contas ativas da família. O valor exibido é o saldo inicial na data
 * informada; a API não calcula saldo atual. O DTO não informa o titular.
 */
export function ContasLista({ contas }: { contas: Conta[] }) {
  if (contas.length === 0) {
    return (
      <StatusPanel icon={Landmark} title="Nenhuma conta ativa" role="status">
        <p>Cadastre as contas e carteiras da família para registrar lançamentos.</p>
      </StatusPanel>
    );
  }

  return (
    <section aria-labelledby="contas-titulo" className="grid gap-3">
      <div className="grid gap-1">
        <h2 id="contas-titulo" className="text-base font-semibold">
          Contas ativas
        </h2>
        <p className="text-xs text-muted-foreground">
          O valor mostrado é o saldo inicial informado no cadastro, não o saldo atual da conta.
        </p>
      </div>
      {/* Celular e tablet: cartões (o saldo fica sempre visível, sem rolagem lateral). */}
      <ul data-slot="card" className="divide-y rounded-xl border bg-card lg:hidden">
        {contas.map((c) => (
          <li key={c.id} className="grid gap-1 px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 font-medium wrap-anywhere">{c.nome}</span>
              <span className="tabular shrink-0 text-sm font-semibold">
                {c.saldoInicial === null ? <span className="font-normal text-muted-foreground">Não informado</span> : formatBRL(c.saldoInicial)}
              </span>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
              <span>{ROTULO_TIPO_CONTA[c.tipo]}</span>
              <span className="tabular">Saldo em {formatCivilDate(c.dataSaldoInicial) ?? "data não informada"}</span>
            </div>
          </li>
        ))}
      </ul>
      {/* A partir de lg (com a barra lateral, a área útil comporta a tabela): tabela. */}
      <div data-slot="card" className="hidden overflow-x-auto rounded-xl border bg-card lg:block">
        <table className="w-full min-w-[34rem] text-sm">
          <caption className="sr-only">Contas ativas com tipo, saldo inicial e data do saldo inicial</caption>
          <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium">Conta</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Tipo</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">Saldo inicial</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">Data do saldo</th>
            </tr>
          </thead>
          <tbody>
            {contas.map((c) => (
              <tr key={c.id} className="border-t first:border-t-0">
                <th scope="row" className="px-4 py-2.5 text-left font-medium wrap-anywhere">{c.nome}</th>
                <td className="px-4 py-2.5">{ROTULO_TIPO_CONTA[c.tipo]}</td>
                <td className="tabular px-4 py-2.5 text-right">
                  {c.saldoInicial === null ? <span className="text-muted-foreground">Não informado</span> : formatBRL(c.saldoInicial)}
                </td>
                <td className="tabular px-4 py-2.5 text-right">
                  {formatCivilDate(c.dataSaldoInicial) ?? <span className="text-muted-foreground">Não informada</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
