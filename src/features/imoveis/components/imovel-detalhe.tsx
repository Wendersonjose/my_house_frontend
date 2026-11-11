import { formatCivilDate, formatInstant } from "@/lib/dates";
import { formatBRL, formatDecimalBR, type Cents } from "@/lib/money";

import { enderecoResumido } from "../format";
import type { Imovel } from "../types";

function Item({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm wrap-anywhere">{children ?? <span className="text-muted-foreground">Não informado</span>}</dd>
    </div>
  );
}

function Secao({ id, titulo, children }: { id: string; titulo: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} data-slot="card" className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 id={id} className="mb-3 text-sm font-semibold">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

const brl = (v: Cents | null) => (v === null ? null : <span className="tabular">{formatBRL(v)}</span>);
const area = (v: Cents | null) => (v === null ? null : <span className="tabular">{formatDecimalBR(v)} m²</span>);

/**
 * Composição da compra com os valores informados no cadastro. Não há saldo
 * devedor, parcelas ou juros na API; nada disso é estimado aqui.
 */
function Aquisicao({ imovel: i }: { imovel: Imovel }) {
  const total = i.valorImovel;
  const pct = (parte: Cents | null) =>
    total !== null && total > BigInt(0) && parte !== null ? Number((parte * BigInt(1000)) / total) / 10 : null;
  const barras = [
    { rotulo: "Entrada", valor: i.valorEntrada, cor: "bg-income" },
    { rotulo: "Financiado", valor: i.valorFinanciado, cor: "bg-expense" },
  ];
  return (
    <div className="grid gap-4">
      <dl className="grid gap-3 sm:grid-cols-2">
        <Item rotulo="Valor do imóvel">{brl(i.valorImovel)}</Item>
        <Item rotulo="Data da compra">{formatCivilDate(i.dataCompra)}</Item>
        <Item rotulo="Entrada">{brl(i.valorEntrada)}</Item>
        <Item rotulo="Valor financiado">{brl(i.valorFinanciado)}</Item>
      </dl>
      {total !== null && total > BigInt(0) && (i.valorEntrada !== null || i.valorFinanciado !== null) ? (
        <div className="grid gap-2">
          <p className="text-xs text-muted-foreground">Proporção sobre o valor do imóvel</p>
          {barras.map((b) => {
            const p = pct(b.valor);
            return (
              <div key={b.rotulo} className="grid grid-cols-[6rem_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs">
                <span>{b.rotulo}</span>
                <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span className={`block h-full rounded-full ${b.cor}`} style={{ width: `${Math.min(p ?? 0, 100)}%` }} />
                </span>
                <span className="tabular text-right">{p === null ? "—" : `${p.toLocaleString("pt-BR")}%`}</span>
              </div>
            );
          })}
        </div>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Valores informados no cadastro. A API não informa saldo devedor, parcelas pagas nem juros do financiamento.
      </p>
    </div>
  );
}

export function ImovelDetalhe({ imovel: i }: { imovel: Imovel }) {
  return (
    <div className="grid gap-4">
      <div data-slot="card" className="grid gap-1 rounded-xl border bg-card p-4 sm:p-5">
        <p className="text-xs text-muted-foreground">{i.tipoImovel ?? "Tipo não informado"}</p>
        <p className="text-lg font-semibold wrap-anywhere">{i.descricao}</p>
        <p className="text-sm text-muted-foreground wrap-anywhere">{enderecoResumido(i) ?? "Endereço não informado"}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Secao id="sec-aquisicao" titulo="Aquisição">
          <Aquisicao imovel={i} />
        </Secao>

        <Secao id="sec-endereco" titulo="Endereço e localização">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item rotulo="Logradouro">{i.logradouro}</Item>
            <Item rotulo="Número">{i.numero}</Item>
            <Item rotulo="Cidade">{i.cidade}</Item>
            <Item rotulo="UF">{i.uf}</Item>
            <Item rotulo="Loteamento">{i.loteamento}</Item>
            <Item rotulo="Quadra / lote">{i.quadra || i.lote ? `${i.quadra ?? "—"} / ${i.lote ?? "—"}` : null}</Item>
          </dl>
        </Secao>

        <Secao id="sec-cartorio" titulo="Dados cartoriais">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item rotulo="Matrícula">{i.matricula}</Item>
            <Item rotulo="Cartório">{i.cartorio}</Item>
            <Item rotulo="CNM">{i.cnm}</Item>
            <Item rotulo="Cadastro municipal">{i.cadastroMunicipal}</Item>
            <Item rotulo="Habite-se nº">{i.numeroHabiteSe}</Item>
            <Item rotulo="Data do Habite-se">{formatCivilDate(i.dataHabiteSe)}</Item>
          </dl>
        </Secao>

        <Secao id="sec-caracteristicas" titulo="Características">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item rotulo="Área do terreno">{area(i.areaTerreno)}</Item>
            <Item rotulo="Área construída">{area(i.areaConstruida)}</Item>
            <Item rotulo="Cadastrado em">{formatInstant(i.createdAt)}</Item>
            <Item rotulo="Atualizado em">{formatInstant(i.updatedAt)}</Item>
          </dl>
        </Secao>
      </div>

      <Secao id="sec-obs" titulo="Observações">
        <p className="whitespace-pre-wrap text-sm wrap-anywhere">{i.observacao ?? <span className="text-muted-foreground">Sem observações.</span>}</p>
      </Secao>
    </div>
  );
}
