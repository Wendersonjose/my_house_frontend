import { ApiErrorState } from "@/components/feedback/api-error-state";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireFamilyScope } from "@/features/familia/scope";
import { currentCivilDate, currentCompetencia, parseCompetencia } from "@/lib/dates";

import { fetchResumoCompetencias } from "../api";
import { buildCompetenciaOptions, selectCompetencia } from "../select";
import { CompetenciaNav } from "./competencia-nav";
import { EvolucaoMensal } from "./evolucao-mensal";
import { ProximosVencimentos } from "./proximos-vencimentos";
import { ResumoManutencoesPainel } from "@/features/manutencoes/components/resumo-painel";
import { ResumoHistorico, ResumoMesVazio, ResumoMetricas } from "./resumo-view";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Busca o resumo no Spring (no servidor) e escolhe o estado a exibir. */
export async function ResumoSection({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const rawCompetencia = typeof params.competencia === "string" ? params.competencia : undefined;
  const pedida = parseCompetencia(rawCompetencia);
  const returnTo = pedida ? `/painel?competencia=${pedida}` : "/painel";

  const scope = await requireFamilyScope(returnTo);
  if (!scope.ok) return scope.view;

  const atual = currentCompetencia(new Date());
  const selecionada = pedida ?? atual;

  const result = await fetchResumoCompetencias(scope.familiaId, scope.accessToken);
  if (!result.ok) {
    return (
      <ApiErrorState
        error={result.error}
        retryHref={returnTo}
        recurso="o resumo"
        sessionAction={<SessionExpiredAction returnTo={returnTo} />}
      />
    );
  }

  const resumos = result.data;
  const resumo = selectCompetencia(resumos, selecionada);
  const opcoes = buildCompetenciaOptions(resumos, atual, selecionada);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <CompetenciaNav selecionada={selecionada} atual={atual} opcoes={opcoes} />
      {rawCompetencia && !pedida ? (
        <p role="status" className="text-sm text-muted-foreground">
          Competência inválida na URL. Exibindo o mês atual.
        </p>
      ) : null}
      {resumo ? (
        <ResumoMetricas resumo={resumo} />
      ) : (
        <ResumoMesVazio competencia={selecionada} temHistorico={resumos.length > 0} />
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <EvolucaoMensal resumos={resumos} />
        <ProximosVencimentos acesso={scope} hoje={currentCivilDate(new Date())} />
      </div>
      <ResumoManutencoesPainel acesso={scope} hoje={currentCivilDate(new Date())} />
      <ResumoHistorico resumos={resumos} selecionada={selecionada} />
    </div>
  );
}
