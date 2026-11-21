import { formatCivilDate, formatInstant } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

import { estaAtrasada } from "../regras";
import { ROTULO_TIPO_MANUTENCAO, type Manutencao } from "../types";
import { AtrasadaBadge, PrioridadeBadge, StatusManutencaoBadge } from "./badges";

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

/**
 * Detalhe com os dados do DTO. As datas de início e conclusão são marcos
 * registrados pela API, não um histórico de eventos (que a API não tem).
 */
export function ManutencaoDetalhe({ m, imovelNome, hoje }: { m: Manutencao; imovelNome: string; hoje: string }) {
  const atrasada = estaAtrasada(m, hoje);
  return (
    <div className="grid gap-4">
      <div data-slot="card" className="grid gap-2 rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap gap-1.5">
          <StatusManutencaoBadge status={m.status} />
          <PrioridadeBadge prioridade={m.prioridade} />
          {atrasada ? <AtrasadaBadge /> : null}
        </div>
        <p className="text-lg font-semibold wrap-anywhere">{m.titulo}</p>
        <p className="text-sm text-muted-foreground wrap-anywhere">
          {imovelNome}
          {m.ambiente ? ` · ${m.ambiente}` : ""} · {ROTULO_TIPO_MANUTENCAO[m.tipo]}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Secao id="m-identificacao" titulo="Identificação">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item rotulo="Imóvel">{imovelNome}</Item>
            <Item rotulo="Ambiente">{m.ambiente}</Item>
            <Item rotulo="Tipo">{ROTULO_TIPO_MANUTENCAO[m.tipo]}</Item>
            <Item rotulo="Prioridade">
              <PrioridadeBadge prioridade={m.prioridade} />
            </Item>
            <div className="sm:col-span-2">
              <Item rotulo="Descrição">{m.descricao ? <span className="whitespace-pre-wrap">{m.descricao}</span> : null}</Item>
            </div>
          </dl>
        </Secao>

        <Secao id="m-planejamento" titulo="Planejamento">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item rotulo="Valor estimado">{m.valorEstimado === null ? null : <span className="tabular">{formatBRL(m.valorEstimado)}</span>}</Item>
            <Item rotulo="Data prevista">
              {m.dataPrevista ? (
                <span className={atrasada ? "font-medium text-warning" : undefined}>{formatCivilDate(m.dataPrevista)}</span>
              ) : null}
            </Item>
            <Item rotulo="Início (registrado pela API)">{formatCivilDate(m.dataInicio)}</Item>
            <Item rotulo="Conclusão (registrada pela API)">{formatCivilDate(m.dataConclusao)}</Item>
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">O valor estimado não representa valor pago.</p>
        </Secao>
      </div>

      <Secao id="m-complementar" titulo="Informações complementares">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <Item rotulo="Observações">{m.observacao ? <span className="whitespace-pre-wrap">{m.observacao}</span> : null}</Item>
          </div>
          <Item rotulo="Criada em">{formatInstant(m.criadoEm)}</Item>
          <Item rotulo="Última atualização">{formatInstant(m.atualizadoEm)}</Item>
        </dl>
      </Secao>
    </div>
  );
}
