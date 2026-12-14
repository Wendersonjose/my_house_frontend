"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { resolveFamilyAccess } from "@/features/familia/access";
import { falhaDeAcesso } from "@/features/familia/falha";
import type { Acesso } from "@/features/financas/api";
import { buscarManutencao } from "@/features/manutencoes/api";
import { estaEncerrada } from "@/features/manutencoes/regras";
import { actionErrorFromApi, invalidInput, unavailable, type ActionFailure, type ActionResult } from "@/lib/actions/result";
import type { ApiError } from "@/lib/api/errors";
import { formatBRL } from "@/lib/money";

import { adicionarItem, alterarSelecao, atualizarCotacao, atualizarItem, cadastrarCotacao, cadastrarFornecedor, excluirItem } from "./api";
import {
  atualizacaoCotacaoPayload,
  cadastroCotacaoPayload,
  cotacaoAtualizacaoSchema,
  cotacaoSchema,
  fornecedorPayload,
  fornecedorSchema,
  itemPayload,
  itemSchema,
} from "./schemas";

/**
 * Mutações de cotações, itens e fornecedores. Entrada validada de novo no
 * servidor; família resolvida no servidor; nenhuma operação é repetida
 * automaticamente. Cada ação é uma requisição independente à API: o
 * sucesso só é informado depois da resposta do backend.
 *
 * O backend responde 409 sem mensagem (ResponseStatusException com
 * include-message=never). Quando há mais de um motivo possível, a
 * manutenção é consultada de novo para dizer qual foi.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ids = (...v: (string | null)[]) => v.every((x) => x === null || UUID_RE.test(x));

async function acesso(returnTo: string): Promise<Acesso | ActionFailure> {
  const a = await resolveFamilyAccess(returnTo);
  if (a.ok) return { accessToken: a.accessToken, familiaId: a.familiaId };
  return falhaDeAcesso(a.failure);
}
const falhou = (v: Acesso | ActionFailure): v is ActionFailure => "ok" in v;

const FINALIZADA = "A manutenção foi concluída ou cancelada: as cotações agora são somente leitura. Nada foi alterado.";

/** 409: manutenção finalizada ou `outroMotivo`. Consulta a manutenção para escolher a mensagem. */
async function conflito(a: Acesso, manutencaoId: string, error: ApiError, outroMotivo: string | null): Promise<ActionFailure> {
  let mensagem = outroMotivo ?? FINALIZADA;
  if (outroMotivo !== null) {
    const m = await buscarManutencao(a, manutencaoId);
    if (m.ok && estaEncerrada(m.data.status)) mensagem = FINALIZADA;
  }
  return actionErrorFromApi(error, { conflict: mensagem });
}

const NAO_ENCONTRADA = "Cotação ou manutenção não encontrada nesta família. Atualize a página.";

// ---------- cotação ----------

/** Cadastra (cotacaoId = null) ou atualiza a cotação. Em caso de sucesso, abre o detalhe da cotação. */
export async function salvarCotacaoAction(manutencaoId: string, cotacaoId: string | null, input: unknown): Promise<ActionResult> {
  if (!ids(manutencaoId, cotacaoId)) return unavailable("Cotação inválida.");
  const retorno = `/manutencoes/${manutencaoId}/cotacoes/${cotacaoId ? `${cotacaoId}/editar` : "nova"}`;

  if (cotacaoId === null) {
    const parsed = cotacaoSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error.issues);
    const a = await acesso(retorno);
    if (falhou(a)) return a;
    const r = await cadastrarCotacao(a, manutencaoId, cadastroCotacaoPayload(parsed.data));
    if (!r.ok) {
      if (r.error.kind === "conflict") return conflito(a, manutencaoId, r.error, null);
      return actionErrorFromApi(r.error, {
        not_found: "Fornecedor ou manutenção não encontrados nesta família. Atualize a página e escolha o fornecedor de novo.",
        validation: "A API recusou os dados da cotação. Confira os campos.",
      });
    }
    redirect(`/manutencoes/${manutencaoId}/cotacoes/${r.data.id}?aviso=cotacao-criada`);
  }

  const parsed = cotacaoAtualizacaoSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const a = await acesso(retorno);
  if (falhou(a)) return a;
  const r = await atualizarCotacao(a, manutencaoId, cotacaoId, atualizacaoCotacaoPayload(parsed.data));
  if (!r.ok) {
    if (r.error.kind === "conflict") return conflito(a, manutencaoId, r.error, null);
    return actionErrorFromApi(r.error, { not_found: NAO_ENCONTRADA, validation: "A API recusou os dados da cotação. Confira os campos." });
  }
  redirect(`/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}?aviso=cotacao-editada`);
}

/**
 * Seleciona ou desmarca UMA cotação. As demais seleções da manutenção não
 * são tocadas (seleção múltipla). Não muda a situação da manutenção nem
 * cria lançamentos financeiros.
 */
export async function alterarSelecaoAction(manutencaoId: string, cotacaoId: string, selecionar: unknown): Promise<ActionResult> {
  if (!ids(manutencaoId, cotacaoId) || typeof selecionar !== "boolean") return unavailable("Operação inválida.");
  const a = await acesso(`/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}`);
  if (falhou(a)) return a;
  const r = await alterarSelecao(a, manutencaoId, cotacaoId, selecionar);
  if (!r.ok) {
    if (r.error.kind === "conflict") {
      const falha = await conflito(a, manutencaoId, r.error, selecionar ? "Uma cotação sem itens não pode ser selecionada. Adicione ao menos um item." : null);
      refresh();
      return falha;
    }
    return actionErrorFromApi(r.error, { not_found: NAO_ENCONTRADA });
  }
  refresh();
  const de = r.data.nomeFornecedor ? ` de ${r.data.nomeFornecedor}` : "";
  return {
    ok: true,
    message: r.data.selecionada
      ? `Cotação${de} marcada como selecionada. As outras seleções foram mantidas.`
      : `Cotação${de} desmarcada. As outras seleções foram mantidas.`,
    data: undefined,
  };
}

// ---------- itens ----------

const totalAtual = (v: { valorTotal: bigint }) => `Total da cotação: ${formatBRL(v.valorTotal)}.`;

/** Adiciona (itemId = null) ou atualiza um item. A API recalcula subtotal e total. */
export async function salvarItemAction(manutencaoId: string, cotacaoId: string, itemId: string | null, input: unknown): Promise<ActionResult> {
  if (!ids(manutencaoId, cotacaoId, itemId)) return unavailable("Item inválido.");
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const a = await acesso(`/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}`);
  if (falhou(a)) return a;
  const body = itemPayload(parsed.data);
  const r = itemId === null ? await adicionarItem(a, manutencaoId, cotacaoId, body) : await atualizarItem(a, manutencaoId, cotacaoId, itemId, body);
  if (!r.ok) {
    if (r.error.kind === "conflict") return conflito(a, manutencaoId, r.error, null);
    return actionErrorFromApi(r.error, {
      not_found: itemId ? "Item não encontrado nesta cotação. Atualize a página." : NAO_ENCONTRADA,
      validation: "A API recusou o item. Confira os campos e se o subtotal não excede o limite.",
    });
  }
  refresh();
  return { ok: true, message: `${itemId === null ? "Item adicionado" : "Item atualizado"}. ${totalAtual(r.data)}`, data: undefined };
}

export async function excluirItemAction(manutencaoId: string, cotacaoId: string, itemId: string): Promise<ActionResult> {
  if (!ids(manutencaoId, cotacaoId, itemId)) return unavailable("Item inválido.");
  const a = await acesso(`/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}`);
  if (falhou(a)) return a;
  const r = await excluirItem(a, manutencaoId, cotacaoId, itemId);
  if (!r.ok) {
    if (r.error.kind === "conflict") {
      const falha = await conflito(
        a,
        manutencaoId,
        r.error,
        "Este é o último item de uma cotação selecionada e não pode ser excluído. Desmarque a cotação antes, se quiser removê-lo.",
      );
      refresh();
      return falha;
    }
    return actionErrorFromApi(r.error, { not_found: "Item não encontrado nesta cotação. Atualize a página." });
  }
  // A linha do item some da tela: o aviso de sucesso vai pela URL (código fixo).
  redirect(`/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}?aviso=item-excluido`);
}

// ---------- fornecedor ----------

/** Cadastra um fornecedor da família ativa e o devolve para o formulário de cotação. */
export async function cadastrarFornecedorAction(input: unknown, retorno: string): Promise<ActionResult<{ id: string; nome: string } | null>> {
  const parsed = fornecedorSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  // Retorno do login: só o formulário de nova cotação (nunca uma URL qualquer vinda do navegador).
  const a = await acesso(typeof retorno === "string" && /^\/manutencoes\/[0-9a-f-]{36}\/cotacoes\/nova$/i.test(retorno) ? retorno : "/manutencoes");
  if (falhou(a)) return a;
  const r = await cadastrarFornecedor(a, fornecedorPayload(parsed.data));
  if (!r.ok) return actionErrorFromApi(r.error, { validation: "A API recusou os dados do fornecedor. Confira os campos." });
  return { ok: true, message: `Fornecedor "${r.data.nome}" cadastrado e escolhido.`, data: { id: r.data.id, nome: r.data.nome } };
}
