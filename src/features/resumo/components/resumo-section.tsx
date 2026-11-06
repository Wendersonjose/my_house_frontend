import { LogIn } from "lucide-react";

import { Button } from "@/components/ui/button";
import { sair } from "@/features/auth/actions";
import { requireAccessToken } from "@/lib/auth/session";
import { currentCompetencia, parseCompetencia } from "@/lib/dates";
import { getFamilyConfig, getSpringConfig } from "@/lib/env";

import { fetchResumoCompetencias } from "../api";
import { buildCompetenciaOptions, selectCompetencia } from "../select";
import { CompetenciaNav } from "./competencia-nav";
import { ApiErrorState, ConfigState } from "./resumo-states";
import { ResumoHistorico, ResumoMesVazio, ResumoMetricas } from "./resumo-view";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Busca o resumo no Spring (no servidor) e escolhe o estado a exibir. */
export async function ResumoSection({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const rawCompetencia = typeof params.competencia === "string" ? params.competencia : undefined;
  const pedida = parseCompetencia(rawCompetencia);
  const returnTo = pedida ? `/painel?competencia=${pedida}` : "/painel";

  const auth = await requireAccessToken(returnTo);
  if (auth.status === "not-configured") return <ConfigState problem="auth-not-configured" />;

  const spring = getSpringConfig();
  if (spring.status !== "ok") {
    return <ConfigState problem={spring.status === "missing" ? "spring-missing" : "spring-invalid"} />;
  }

  const family = getFamilyConfig();
  if (family.status !== "ok") {
    const map = {
      missing: "family-missing",
      invalid: "family-invalid",
      "blocked-environment": "family-blocked-environment",
    } as const;
    return <ConfigState problem={map[family.status]} />;
  }

  const atual = currentCompetencia(new Date());
  const selecionada = pedida ?? atual;

  const result = await fetchResumoCompetencias(family.familiaId, auth.accessToken);
  if (!result.ok) {
    return (
      <ApiErrorState
        error={result.error}
        retryHref={returnTo}
        sessionAction={
          <form action={sair}>
            <input type="hidden" name="motivo" value="sessao-expirada" />
            <input type="hidden" name="next" value={returnTo} />
            <Button type="submit" size="sm">
              <LogIn aria-hidden="true" />
              Entrar novamente
            </Button>
          </form>
        }
      />
    );
  }

  const resumos = result.data;
  const resumo = selectCompetencia(resumos, selecionada);
  const opcoes = buildCompetenciaOptions(resumos, atual, selecionada);

  return (
    <div className="grid gap-6">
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
      <ResumoHistorico resumos={resumos} selecionada={selecionada} />
    </div>
  );
}
