import Link from "next/link";
import {
  Ban,
  CloudOff,
  FileQuestion,
  FileWarning,
  GitMerge,
  KeyRound,
  ServerCrash,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/api/errors";

import { StatusPanel } from "./status-panel";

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
 * Estado de erro padrão para respostas da API Spring.
 * 401 (sessão) e 403 (sem acesso) são distintos: 403 não desloga o usuário.
 */
export function ApiErrorState({
  error,
  retryHref,
  sessionAction,
  recurso = "os dados",
}: {
  error: ApiError;
  retryHref: string;
  /** Ação que encerra a sessão e leva ao login (usada no 401). */
  sessionAction?: React.ReactNode;
  /** Complemento do título, ex.: "o resumo", "as categorias". */
  recurso?: string;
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
            Sua conta está autenticada, mas não tem vínculo ativo com a família informada. Peça a um membro
            responsável para confirmar seu acesso.
          </p>
        </StatusPanel>
      );
    case "not_found":
      return (
        <StatusPanel icon={FileQuestion} title={`Não encontramos ${recurso}`} role="alert" actions={<RetryLink href={retryHref} />}>
          <p>{error.message ?? "A API não encontrou o recurso solicitado."}</p>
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
    case "conflict":
      return (
        <StatusPanel icon={GitMerge} title="Conflito com o estado atual" tone="warning" role="alert" actions={<RetryLink href={retryHref} />}>
          <p>{error.message ?? "A operação não pôde ser concluída porque os dados mudaram ou já existem."}</p>
        </StatusPanel>
      );
    case "payload_too_large":
      return (
        <StatusPanel icon={FileWarning} title="Arquivo ou envio grande demais" tone="warning" role="alert">
          <p>O tamanho enviado ultrapassa o limite aceito.</p>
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
        <StatusPanel icon={TriangleAlert} title={`Não foi possível carregar ${recurso}`} tone="danger" role="alert" actions={<RetryLink href={retryHref} />}>
          <p>{error.status ? `A API respondeu com status ${error.status}.` : "Ocorreu um erro inesperado."}</p>
        </StatusPanel>
      );
  }
}
