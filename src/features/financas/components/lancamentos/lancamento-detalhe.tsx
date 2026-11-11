import { formatCivilDate, formatCompetencia, formatInstant, type Competencia } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

import { estaVencido, rotuloMembro } from "../../lancamentos";
import { ROTULO_TIPO_CATEGORIA, type Lancamento } from "../../types";
import { StatusBadge, TipoBadge, VencidoBadge } from "./badges";

function Item({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm wrap-anywhere">{children}</dd>
    </div>
  );
}

const vazio = <span className="text-muted-foreground">Não informado</span>;

/** Detalhe do lançamento, separando competência, vencimento, efetivação e auditoria. */
export function LancamentoDetalhe({
  lancamento: l,
  usuarioAtualId,
  contaNome,
  categoriaNome,
  imovelNome,
  hoje,
}: {
  lancamento: Lancamento;
  usuarioAtualId: string;
  contaNome: string | null;
  categoriaNome: string | null;
  imovelNome: string | null;
  hoje: string;
}) {
  const vencido = estaVencido(l, hoje);
  return (
    <div className="grid gap-4">
      <div data-slot="card" className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <TipoBadge tipo={l.tipo} />
          <StatusBadge status={l.status} />
          {vencido ? <VencidoBadge /> : null}
        </div>
        <p className="text-lg font-semibold wrap-anywhere">{l.descricao}</p>
        <p className="tabular text-2xl font-semibold tracking-tight">
          <span className="sr-only">{ROTULO_TIPO_CATEGORIA[l.tipo]} de </span>
          {formatBRL(l.valor)}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="sec-datas" data-slot="card" className="rounded-xl border bg-card p-4 sm:p-5">
          <h2 id="sec-datas" className="mb-3 text-sm font-semibold">
            Datas
          </h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item rotulo="Competência">{formatCompetencia(l.competencia.slice(0, 7) as Competencia)}</Item>
            <Item rotulo="Vencimento">{formatCivilDate(l.vencimento) ?? vazio}</Item>
            <Item rotulo={l.tipo === "RECEITA" ? "Recebido em" : "Pago em"}>
              {l.status === "EFETIVADO" ? (formatCivilDate(l.efetivadoEm) ?? vazio) : <span className="text-muted-foreground">Ainda não efetivado</span>}
            </Item>
          </dl>
        </section>

        <section aria-labelledby="sec-classificacao" data-slot="card" className="rounded-xl border bg-card p-4 sm:p-5">
          <h2 id="sec-classificacao" className="mb-3 text-sm font-semibold">
            Classificação
          </h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item rotulo="Conta">{contaNome ?? <span className="text-muted-foreground">Conta inativa ou indisponível</span>}</Item>
            <Item rotulo="Categoria">{categoriaNome ?? <span className="text-muted-foreground">Categoria indisponível</span>}</Item>
            <Item rotulo="Imóvel">{l.imovelId === null ? <span className="text-muted-foreground">Nenhum</span> : (imovelNome ?? `Imóvel #${l.imovelId}`)}</Item>
          </dl>
        </section>

        <section aria-labelledby="sec-autoria" data-slot="card" className="rounded-xl border bg-card p-4 sm:p-5">
          <h2 id="sec-autoria" className="mb-3 text-sm font-semibold">
            Autoria
          </h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item rotulo="Registrado por">{rotuloMembro(l.autorUsuarioId, usuarioAtualId)}</Item>
            <Item rotulo="Responsável">{rotuloMembro(l.responsavelUsuarioId, usuarioAtualId)}</Item>
            <Item rotulo="Criado em">{formatInstant(l.criadoEm) ?? vazio}</Item>
            <Item rotulo="Atualizado em">{formatInstant(l.atualizadoEm) ?? vazio}</Item>
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">
            A API identifica autor e responsável pelo login, sem informar nomes dos membros.
          </p>
        </section>

        <section aria-labelledby="sec-obs" data-slot="card" className="rounded-xl border bg-card p-4 sm:p-5">
          <h2 id="sec-obs" className="mb-3 text-sm font-semibold">
            Observações
          </h2>
          <p className="whitespace-pre-wrap text-sm wrap-anywhere">{l.observacao ?? <span className="text-muted-foreground">Sem observações.</span>}</p>
        </section>
      </div>
    </div>
  );
}
