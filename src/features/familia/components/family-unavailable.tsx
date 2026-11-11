import { Users } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { StatusPanel } from "@/components/feedback/status-panel";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import type { FamilyContext } from "@/lib/family/context";
import { rotuloPapel } from "@/lib/family/selecao";

import { FamiliaSeletor } from "./familia-seletor";

/**
 * Estado exibido quando não há família selecionada para consultar a API:
 * sem vínculo ativo, várias famílias aguardando escolha ou falha ao consultar
 * GET /familias/minhas. Nenhum dado de família é buscado nesses casos.
 */
export function FamilyUnavailableState({
  contexto,
  returnTo,
}: {
  contexto: Exclude<FamilyContext, { status: "selecionada" }>;
  returnTo: string;
}) {
  if (contexto.status === "nenhuma") {
    return (
      <StatusPanel icon={Users} title="Nenhuma família vinculada" role="status">
        <p>
          Sua conta não tem vínculo ativo com nenhuma família. Os dados financeiros, documentos e o cadastro de imóveis
          ficam indisponíveis até que um administrador da família inclua você.
        </p>
      </StatusPanel>
    );
  }
  if (contexto.status === "escolher") {
    return (
      <StatusPanel icon={Users} title="Escolha a família" tone="info" role="status">
        <p>Sua conta participa de mais de uma família. Escolha qual deseja consultar; dá para trocar depois em Configurações.</p>
        <FamiliaSeletor
          familias={contexto.familias.map((f) => ({ familiaId: f.familiaId, nome: f.nome, papel: rotuloPapel(f.papel) }))}
          atual={null}
          destino={returnTo}
        />
      </StatusPanel>
    );
  }
  return (
    <ApiErrorState
      error={contexto.error}
      retryHref={returnTo}
      recurso="as suas famílias"
      sessionAction={<SessionExpiredAction returnTo={returnTo} />}
    />
  );
}
