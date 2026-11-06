import { Users } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import type { FamilyContextUnavailableReason } from "@/lib/family/context";

const TEXTO: Record<FamilyContextUnavailableReason, { title: string; body: string; dev?: string }> = {
  "descoberta-pendente": {
    title: "Família ainda não identificada",
    body: "A identificação automática da família do usuário ainda não está disponível na API. Os dados da família ficam bloqueados até que o vínculo possa ser confirmado.",
    dev: "Em desenvolvimento local, defina APP_DEV_FAMILY_ID para homologar. O Spring continua verificando o vínculo.",
  },
  "configuracao-invalida": {
    title: "Identificador de família inválido",
    body: "A família configurada para homologação não é um UUID válido.",
  },
  "bloqueada-no-ambiente": {
    title: "Família de homologação bloqueada neste ambiente",
    body: "Um identificador fixo de família só é aceito em desenvolvimento local ou em ambiente explicitamente isolado.",
  },
};

/** Estado exibido quando não há contexto de família autorizado para consultar a API. */
export function FamilyUnavailableState({
  motivo,
  showDevHint = process.env.NODE_ENV === "development",
}: {
  motivo: FamilyContextUnavailableReason;
  showDevHint?: boolean;
}) {
  const { title, body, dev } = TEXTO[motivo];
  return (
    <StatusPanel icon={Users} title={title} tone="warning" role="status">
      <p>{body}</p>
      {showDevHint && dev ? <p>{dev}</p> : null}
    </StatusPanel>
  );
}
