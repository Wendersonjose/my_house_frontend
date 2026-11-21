"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { resolveFamilyAccess } from "@/features/familia/access";
import { falhaDeAcesso } from "@/features/familia/falha";
import type { Acesso } from "@/features/financas/api";
import { actionErrorFromApi, invalidInput, unavailable, type ActionFailure, type ActionResult } from "@/lib/actions/result";
import { formatBRL } from "@/lib/money";

import { alterarStatusManutencao, atualizarManutencao, buscarManutencao, cadastrarManutencao } from "./api";
import { ACOES_MANUTENCAO, ROTULO_ACAO, estaEncerrada, type AcaoManutencao } from "./regras";
import { atualizacaoPayload, cadastroPayload, manutencaoSchema } from "./schemas";
import { ROTULO_PRIORIDADE, ROTULO_STATUS_MANUTENCAO, type Manutencao } from "./types";

/**
 * Mutações de manutenções. Entrada validada de novo no servidor; família
 * resolvida no servidor; nenhuma operação é repetida automaticamente após
 * 409 (conflito de status ou de versão).
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function acesso(returnTo: string): Promise<Acesso | ActionFailure> {
  const a = await resolveFamilyAccess(returnTo);
  if (a.ok) return { accessToken: a.accessToken, familiaId: a.familiaId };
  return falhaDeAcesso(a.failure);
}
const falhou = (v: Acesso | ActionFailure): v is ActionFailure => "ok" in v;

/** Como o registro está no servidor depois de um 409 (texto já formatado, serializável). */
export type VersaoServidor = {
  status: string;
  encerrada: boolean;
  titulo: string;
  prioridade: string;
  valorEstimado: string | null;
  dataPrevista: string | null;
  atualizadoEm: string | null;
};

export type ResultadoSalvar = ActionResult | (ActionFailure & { atual: VersaoServidor | null });

const versao = (m: Manutencao): VersaoServidor => ({
  status: ROTULO_STATUS_MANUTENCAO[m.status],
  encerrada: estaEncerrada(m.status),
  titulo: m.titulo,
  prioridade: ROTULO_PRIORIDADE[m.prioridade],
  valorEstimado: m.valorEstimado === null ? null : formatBRL(m.valorEstimado),
  dataPrevista: m.dataPrevista,
  atualizadoEm: m.atualizadoEm,
});

const ERRO_400 = "A API recusou os dados. Confira se o imóvel pertence à família selecionada e os limites dos campos.";

/** Cadastra (id = null) ou atualiza com PUT. Em caso de sucesso, abre o detalhe. */
export async function salvarManutencaoAction(id: string | null, input: unknown): Promise<ResultadoSalvar> {
  if (id !== null && !UUID_RE.test(id)) return unavailable("Manutenção inválida.");
  const parsed = manutencaoSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const a = await acesso(id ? `/manutencoes/${id}/editar` : "/manutencoes/nova");
  if (falhou(a)) return a;

  if (id === null) {
    const r = await cadastrarManutencao(a, cadastroPayload(parsed.data));
    if (!r.ok) return actionErrorFromApi(r.error, { validation: ERRO_400 });
    redirect(`/manutencoes/${r.data.id}?aviso=manutencao-criada`);
  }

  const r = await atualizarManutencao(a, id, atualizacaoPayload(parsed.data));
  if (!r.ok) {
    if (r.error.kind === "conflict") {
      // Consulta de novo para mostrar a versão atual; os dados digitados ficam no formulário.
      const atual = await buscarManutencao(a, id);
      const base = actionErrorFromApi(r.error, {
        conflict: "A manutenção foi alterada ou encerrada por outra operação. Nada foi salvo.",
      });
      return { ...base, atual: atual.ok ? versao(atual.data) : null };
    }
    return actionErrorFromApi(r.error, { validation: ERRO_400, not_found: "Manutenção não encontrada nesta família." });
  }
  redirect(`/manutencoes/${id}?aviso=manutencao-editada`);
}

/**
 * PATCH de status. Após sucesso ou 409, os dados da tela são recarregados do
 * servidor. No detalhe (`destino = "detalhe"`), o sucesso volta ao detalhe com
 * um aviso novo (lista fixa de destinos, nunca URL vinda do navegador).
 */
export async function alterarStatusManutencaoAction(id: string, acao: unknown, destino?: unknown): Promise<ActionResult> {
  if (!UUID_RE.test(id)) return unavailable("Manutenção inválida.");
  if (typeof acao !== "string" || !(ACOES_MANUTENCAO as readonly string[]).includes(acao)) return unavailable("Ação inválida.");
  const a = await acesso(`/manutencoes/${id}`);
  if (falhou(a)) return a;

  const r = await alterarStatusManutencao(a, id, acao as AcaoManutencao);
  if (!r.ok) {
    if (r.error.kind === "conflict") {
      refresh();
      return {
        ok: false,
        kind: "conflict",
        message: `Não foi possível "${ROTULO_ACAO[acao as AcaoManutencao].toLowerCase()}": a situação mudou ou a transição não é permitida. Os dados foram atualizados; confira antes de tentar de novo.`,
        fieldErrors: {},
      };
    }
    return actionErrorFromApi(r.error, { not_found: "Manutenção não encontrada nesta família." });
  }
  if (destino === "detalhe") redirect(`/manutencoes/${id}?aviso=situacao-alterada`);
  refresh();
  return { ok: true, message: `Situação alterada para "${ROTULO_STATUS_MANUTENCAO[r.data.status]}".`, data: undefined };
}
