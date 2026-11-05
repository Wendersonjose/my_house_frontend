import Link from "next/link";
import {
  Ban,
  CloudOff,
  FileQuestion,
  KeyRound,
  ServerCrash,
  Settings2,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/api/errors";

export type ConfigProblem =
  | "auth-not-configured"
  | "spring-missing"
  | "spring-invalid"
  | "family-missing"
  | "family-invalid"
  | "family-blocked-environment";

const CONFIG_TEXT: Record<ConfigProblem, { title: string; body: string }> = {
  "auth-not-configured": {
    title: "Autenticação não configurada",
    body: "Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no ambiente do frontend.",
  },
  "spring-missing": {
    title: "API não configurada",
    body: "Defina SPRING_API_BASE_URL (ex.: http://localhost:8080) para carregar o resumo.",
  },
  "spring-invalid": {
    title: "Endereço da API inválido",
    body: "SPRING_API_BASE_URL deve ser uma URL http(s) sem usuário, senha, query ou fragmento.",
  },
  "family-missing": {
    title: "Família não configurada",
    body: "A API ainda não oferece descoberta de famílias. Para homologar, defina APP_DEV_FAMILY_ID em desenvolvimento local. O vínculo continua sendo verificado pela API.",
  },
  "family-invalid": {
    title: "Identificador de família inválido",
    body: "APP_DEV_FAMILY_ID deve ser um UUID.",
  },
  "family-blocked-environment": {
    title: "Família de desenvolvimento bloqueada neste ambiente",
    body: "APP_DEV_FAMILY_ID só é aceito em `next dev` ou com APP_ISOLATED_ENVIRONMENT=true em ambiente isolado.",
  },
};

export function ConfigState({ problem }: { problem: ConfigProblem }) {
  const { title, body } = CONFIG_TEXT[problem];
  return (
    <StatusPanel icon={Settings2} title={title} tone="warning" role="status">
      <p>{body}</p>
      <p>Nenhum dado é exibido até a configuração ser concluída.</p>
    </StatusPanel>
  );
}

function RetryLink({ href }: { href: string }) {
  return (
    <Button asChild variant="outline" size="sm">
      <Link href={href} prefetch={false}>
        Tentar novamente
      </Link>
    </Button>
  );
}

/**
 * Estados de erro da API. 401 (sessão) e 403 (sem acesso) são exibidos de
 * forma distinta: 403 não desloga o usuário.
 */
export function ApiErrorState({
  error,
  retryHref,
  sessionAction,
}: {
  error: ApiError;
  retryHref: string;
  /** Formulário que encerra a sessão e leva ao login (usado no 401). */
  sessionAction?: React.ReactNode;
}) {
  switch (error.kind) {
    case "unauthorized":
      return (
        <StatusPanel icon={KeyRound} title="Sua sessão expirou" tone="warning" role="alert" actions={sessionAction}>
          <p>A API não aceitou suas credenciais. Entre novamente para continuar.</p>
        </StatusPanel>
      );
    case "forbidden":
      return (
        <StatusPanel icon={ShieldAlert} title="Sem acesso a esta família" tone="warning" role="alert">
          <p>
            Sua conta está autenticada, mas não tem vínculo ativo com a família configurada. Peça a um membro
            responsável para confirmar seu acesso.
          </p>
        </StatusPanel>
      );
    case "not_found":
      return (
        <StatusPanel icon={FileQuestion} title="Resumo não encontrado" role="alert" actions={<RetryLink href={retryHref} />}>
          <p>A API não encontrou o recurso solicitado. Confira a configuração do endereço da API.</p>
        </StatusPanel>
      );
    case "validation":
      return (
        <StatusPanel icon={Ban} title="Requisição recusada pela API" tone="danger" role="alert">
          <p>{error.message ?? "Os dados enviados não foram aceitos."}</p>
          {error.fieldErrors.length > 0 ? (
            <ul className="list-inside list-disc">
              {error.fieldErrors.map((f) => (
                <li key={`${f.campo}-${f.mensagem}`}>
                  <span className="font-medium">{f.campo}</span>: {f.mensagem}
                </li>
              ))}
            </ul>
          ) : null}
        </StatusPanel>
      );
    case "network":
      return (
        <StatusPanel icon={CloudOff} title="Não foi possível conectar à API" tone="danger" role="alert" actions={<RetryLink href={retryHref} />}>
          <p>Verifique se o backend está em execução e acessível a partir do servidor do frontend.</p>
        </StatusPanel>
      );
    case "server":
      return (
        <StatusPanel icon={ServerCrash} title="A API está indisponível" tone="danger" role="alert" actions={<RetryLink href={retryHref} />}>
          <p>O servidor respondeu com erro {error.status}. Tente novamente em instantes.</p>
        </StatusPanel>
      );
    case "invalid_response":
      return (
        <StatusPanel icon={TriangleAlert} title="Resposta fora do contrato" tone="danger" role="alert" actions={<RetryLink href={retryHref} />}>
          <p>A API respondeu em um formato inesperado. Os dados não foram exibidos para evitar valores incorretos.</p>
        </StatusPanel>
      );
    default:
      return (
        <StatusPanel icon={TriangleAlert} title="Não foi possível carregar o resumo" tone="danger" role="alert" actions={<RetryLink href={retryHref} />}>
          <p>{error.status ? `A API respondeu com status ${error.status}.` : "Ocorreu um erro inesperado."}</p>
        </StatusPanel>
      );
  }
}
