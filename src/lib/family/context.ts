import "server-only";

import { getFamilyConfig } from "@/lib/env";

/**
 * Ponto único de resolução da família usada nas chamadas ao Spring.
 *
 * Hoje a API não oferece descoberta de famílias (em desenvolvimento no
 * backend). Enquanto isso:
 *  - em produção o contexto fica sempre indisponível (nada de UUID fixo);
 *  - em `next dev` ou ambiente explicitamente isolado, APP_DEV_FAMILY_ID
 *    pode ser usado para homologação.
 *
 * Um contexto "selecionada" NÃO é prova de autorização: o Spring confirma o
 * vínculo ativo em cada requisição e responde 403 quando ele não existe.
 *
 * Quando o endpoint real existir, somente esta função muda (recebendo o
 * token do usuário para consultar as famílias vinculadas).
 */

export type FamilyContextUnavailableReason =
  | "descoberta-pendente" // API sem endpoint de famílias e sem configuração de dev
  | "configuracao-invalida" // APP_DEV_FAMILY_ID não é UUID
  | "bloqueada-no-ambiente"; // APP_DEV_FAMILY_ID definido fora de dev/ambiente isolado

export type FamilyContext =
  | { status: "selecionada"; familiaId: string; origem: "configuracao-desenvolvimento" }
  | { status: "indisponivel"; motivo: FamilyContextUnavailableReason };

export async function resolveFamilyContext(
  env: Record<string, string | undefined> = process.env,
): Promise<FamilyContext> {
  const config = getFamilyConfig(env);
  switch (config.status) {
    case "ok":
      return { status: "selecionada", familiaId: config.familiaId, origem: "configuracao-desenvolvimento" };
    case "invalid":
      return { status: "indisponivel", motivo: "configuracao-invalida" };
    case "blocked-environment":
      return { status: "indisponivel", motivo: "bloqueada-no-ambiente" };
    default:
      return { status: "indisponivel", motivo: "descoberta-pendente" };
  }
}
