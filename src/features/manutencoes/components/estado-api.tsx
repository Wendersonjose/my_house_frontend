import { Wrench } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { StatusPanel } from "@/components/feedback/status-panel";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import type { ApiError } from "@/lib/api/errors";

/**
 * Erro ao listar manutenções. 404 na LISTA significa que a rota não existe na
 * API em uso (por exemplo, um backend local desatualizado): isso é dito com
 * clareza em vez de "não encontrado". O módulo já está publicado na `main`.
 */
export function ErroManutencoes({ error, retorno }: { error: ApiError; retorno: string }) {
  if (error.kind === "not_found") {
    return (
      <StatusPanel icon={Wrench} title="Manutenções não disponíveis nesta API" tone="info" role="status">
        <p>
          A API em uso não respondeu às rotas <code>/familias/&#123;familiaId&#125;/manutencoes</code>. Confira se o backend
          configurado está atualizado com o módulo de manutenções.
        </p>
      </StatusPanel>
    );
  }
  return <ApiErrorState error={error} retryHref={retorno} recurso="as manutenções" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
}
