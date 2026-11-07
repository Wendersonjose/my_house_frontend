import { Settings2 } from "lucide-react";

import { StatusPanel } from "./status-panel";

export type ConfigProblem = "auth-not-configured" | "spring-missing" | "spring-invalid";

const CONFIG_TEXT: Record<ConfigProblem, { title: string; body: string }> = {
  "auth-not-configured": {
    title: "Autenticação não configurada",
    body: "Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no ambiente do frontend.",
  },
  "spring-missing": {
    title: "API não configurada",
    body: "Defina SPRING_API_BASE_URL (ex.: http://localhost:8080) para carregar os dados.",
  },
  "spring-invalid": {
    title: "Endereço da API inválido",
    body: "SPRING_API_BASE_URL deve ser uma URL http(s) sem usuário, senha, query ou fragmento.",
  },
};

/** Configuração de ambiente ausente: nenhum dado é exibido até ser corrigida. */
export function ConfigState({ problem }: { problem: ConfigProblem }) {
  const { title, body } = CONFIG_TEXT[problem];
  return (
    <StatusPanel icon={Settings2} title={title} tone="warning" role="status">
      <p>{body}</p>
      <p>Nenhum dado é exibido até a configuração ser concluída.</p>
    </StatusPanel>
  );
}
