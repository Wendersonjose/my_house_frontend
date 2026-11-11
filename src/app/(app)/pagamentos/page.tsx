import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarClock, CircleCheck, Filter, TriangleAlert } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { selectClass } from "@/components/forms/styles";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireFamilyScope } from "@/features/familia/scope";
import { LIMITE_LANCAMENTOS, listarLancamentos } from "@/features/financas/api";
import { aviso } from "@/features/financas/avisos";
import { carregarDadosApoio } from "@/features/financas/loaders";
import { lerSituacao, montarAgenda, ROTULO_SITUACAO_AGENDA, SITUACOES_AGENDA } from "@/features/pagamentos/agenda";
import { AgendaLista } from "@/features/pagamentos/components/agenda-lista";
import { AgendaResumo } from "@/features/pagamentos/components/agenda-resumo";
import { currentCivilDate, currentCompetencia, formatCompetencia, parseCompetencia, shiftCompetencia } from "@/lib/dates";

export const metadata: Metadata = { title: "Pagamentos" };

type Params = Record<string, string | string[] | undefined>;

async function Conteudo({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const mesRaw = typeof params.mes === "string" ? params.mes : undefined;
  // Padrão: todas as competências, para não esconder vencidos de meses anteriores.
  const mes = mesRaw && mesRaw !== "todas" ? parseCompetencia(mesRaw) : null;
  const situacao = lerSituacao(params.situacao);
  const retorno = `/pagamentos?mes=${mes ?? "todas"}&situacao=${situacao}`;

  const scope = await requireFamilyScope(retorno);
  if (!scope.ok) return scope.view;

  const agora = new Date();
  const hoje = currentCivilDate(agora);
  const atual = currentCompetencia(agora);
  const [lista, apoio] = await Promise.all([listarLancamentos(scope, { mes, imovelId: null }), carregarDadosApoio(scope)]);
  if (!lista.ok || !apoio.ok) {
    const error = !lista.ok ? lista.error : !apoio.ok ? apoio.error : null;
    return <ApiErrorState error={error!} retryHref={retorno} recurso="os pagamentos" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }

  const agenda = montarAgenda(lista.data, hoje);
  const nomes = {
    contas: new Map(apoio.contas.map((c) => [c.id, c.nome])),
    categorias: new Map(apoio.categorias.map((c) => [c.id, c.nome])),
    imoveis: new Map((apoio.imoveis ?? []).map((i) => [i.id, i.descricao])),
  };
  const meses = Array.from({ length: 25 }, (_, i) => shiftCompetencia(mes ?? atual, 12 - i));
  const mensagem = aviso(params.aviso);

  return (
    <div className="grid gap-6">
      {mensagem ? <Notice tone="success">{mensagem}</Notice> : null}
      <form method="get" action="/pagamentos" aria-label="Filtros de pagamentos" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <div className="grid gap-1.5">
          <label htmlFor="pag-mes" className="text-sm font-medium">
            Competência <span className="text-xs font-normal text-muted-foreground">(API)</span>
          </label>
          <select id="pag-mes" name="mes" defaultValue={mes ?? "todas"} className={selectClass}>
            <option value="todas">Todas as competências</option>
            {meses.map((m) => (
              <option key={m} value={m}>
                {formatCompetencia(m)}
                {m === atual ? " (atual)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="pag-situacao" className="text-sm font-medium">
            Situação <span className="text-xs font-normal text-muted-foreground">(nesta página)</span>
          </label>
          <select id="pag-situacao" name="situacao" defaultValue={situacao} className={selectClass}>
            {SITUACOES_AGENDA.map((s) => (
              <option key={s} value={s}>
                {ROTULO_SITUACAO_AGENDA[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="sm" className="h-9">
            <Filter aria-hidden="true" />
            Aplicar
          </Button>
          <Button asChild variant="ghost" size="sm" className="h-9">
            <Link href="/pagamentos">Limpar</Link>
          </Button>
        </div>
      </form>

      {lista.data.length >= LIMITE_LANCAMENTOS ? (
        <Notice tone="info">
          A API devolveu o limite de {LIMITE_LANCAMENTOS} lançamentos e não oferece paginação: a agenda pode estar incompleta.
          Escolha uma competência para reduzir o recorte.
        </Notice>
      ) : null}

      <AgendaResumo agenda={agenda} />

      {situacao !== "efetivados" ? (
        <AgendaLista id="agenda-vencidos" titulo="Vencidos" icon={TriangleAlert} itens={agenda.vencidos} vazio="Nenhum lançamento vencido" hoje={hoje} nomes={nomes} />
      ) : null}
      {situacao === "pendentes" ? (
        <AgendaLista id="agenda-a-vencer" titulo="A vencer" icon={CalendarClock} itens={agenda.aVencer} vazio="Nenhum lançamento a vencer" hoje={hoje} nomes={nomes} />
      ) : null}
      {situacao === "efetivados" ? (
        <AgendaLista id="agenda-efetivados" titulo="Histórico de efetivados" icon={CircleCheck} itens={agenda.efetivados} vazio="Nenhum lançamento efetivado" hoje={hoje} nomes={nomes} />
      ) : null}
    </div>
  );
}

export default function PagamentosPage({ searchParams }: PageProps<"/pagamentos">) {
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Pagamentos"
        description="Vencimentos dos lançamentos previstos e histórico dos efetivados. Registrar pagamento marca o lançamento como efetivado; não movimenta dinheiro."
      />
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando pagamentos…</span>
            <Skeleton className="h-24 rounded-xl" />
            <div className="grid gap-3 sm:grid-cols-3">
              <Skeleton className="h-28 rounded-xl" />
              <Skeleton className="h-28 rounded-xl" />
              <Skeleton className="h-28 rounded-xl" />
            </div>
            <Skeleton className="h-64 rounded-xl" />
          </div>
        }
      >
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
