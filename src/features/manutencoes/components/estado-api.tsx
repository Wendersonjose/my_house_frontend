import { Wrench } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { StatusPanel } from "@/components/feedback/status-panel";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import type { ApiError } from "@/lib/api/errors";

/**
 * Erro ao listar manutenções. 404 na LISTA significa que a rota ainda não
 * existe na API publicada (o módulo está numa branch do backend ainda não
 * implantada): isso é dito com clareza em vez de "não encontrado".
 */
export function ErroManutencoes({ error, retorno }: { error: ApiError; retorno: string }) {
  if (error.kind === "not_found") {
    return (
      <StatusPanel icon={Wrench} title="Manutenções ainda não disponíveis na API" tone="info" role="status">
        <p>
          O módulo de manutenções ainda não foi publicado na API em uso. As telas estão prontas e passam a funcionar assim que
          as rotas <code>/familias/&#123;familiaId&#125;/manutencoes</code> estiverem implantadas.
        </p>
      </StatusPanel>
    );
  }
  return <ApiErrorState error={error} retryHref={retorno} recurso="as manutenções" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
}
