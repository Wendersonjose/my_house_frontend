"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { resolveFamilyAccess } from "@/features/familia/access";
import { currentCivilDate } from "@/lib/dates";
import { actionErrorFromApi, invalidInput, unavailable, type ActionFailure, type ActionResult } from "@/lib/actions/result";

import {
  atualizarLancamento,
  buscarLancamento,
  criarCategoria,
  criarConta,
  criarLancamento,
  desativarCategoria,
  renomearCategoria,
  type Acesso,
} from "./api";
import { transicaoPermitida } from "./lancamentos";
import {
  categoriaCriarPayload,
  categoriaCriarSchema,
  categoriaRenomearPayload,
  categoriaRenomearSchema,
  contaCriarPayload,
  contaCriarSchema,
  lancamentoPayload,
  lancamentoSchema,
} from "./schemas";

/**
 * Mutações financeiras. Cada ação:
 * - revalida a entrada no servidor com o mesmo schema do formulário;
 * - resolve sessão e família no servidor (o navegador não informa família);
 * - repassa o JWT apenas ao Spring, que confirma o vínculo;
 * - atualiza a tela com `refresh()` (dados privados não usam cache).
 * O Next.js valida a origem das Server Actions.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function acesso(returnTo: string): Promise<Acesso | ActionFailure> {
  const access = await resolveFamilyAccess(returnTo);
  if (access.ok) return { accessToken: access.accessToken, familiaId: access.familiaId };
  return unavailable(
    access.failure.reason === "familia"
      ? "A família ainda não foi identificada. Nenhum dado foi enviado."
      : "A integração não está configurada neste ambiente. Nenhum dado foi enviado.",
  );
}

const isFailure = (v: Acesso | ActionFailure): v is ActionFailure => "ok" in v;

// ---------------------------------------------------------------- Categorias

export async function criarCategoriaAction(input: unknown): Promise<ActionResult> {
  const parsed = categoriaCriarSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const a = await acesso("/financas/categorias");
  if (isFailure(a)) return a;

  const result = await criarCategoria(a, categoriaCriarPayload(parsed.data));
  if (!result.ok) {
    return actionErrorFromApi(result.error, {
      conflict: "Já existe uma categoria com esse nome e tipo (inclusive entre as desativadas).",
    });
  }
  refresh();
  return { ok: true, message: `Categoria "${result.data.nome}" criada.`, data: undefined };
}

export async function renomearCategoriaAction(id: string, input: unknown): Promise<ActionResult> {
  if (!UUID_RE.test(id)) return unavailable("Categoria inválida.");
  const parsed = categoriaRenomearSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const a = await acesso("/financas/categorias");
  if (isFailure(a)) return a;

  const result = await renomearCategoria(a, id, categoriaRenomearPayload(parsed.data));
  if (!result.ok) {
    return actionErrorFromApi(result.error, {
      conflict: "Já existe uma categoria com esse nome e tipo, ou esta categoria foi desativada.",
      not_found: "Categoria não encontrada nesta família.",
    });
  }
  refresh();
  return { ok: true, message: `Categoria renomeada para "${result.data.nome}".`, data: undefined };
}

export async function desativarCategoriaAction(id: string): Promise<ActionResult> {
  if (!UUID_RE.test(id)) return unavailable("Categoria inválida.");
  const a = await acesso("/financas/categorias");
  if (isFailure(a)) return a;

  const result = await desativarCategoria(a, id);
  if (!result.ok) return actionErrorFromApi(result.error, { not_found: "Categoria não encontrada nesta família." });
  // A categoria sai da lista; o aviso vai para o topo da página (código genérico, sem dados na URL).
  redirect("/financas/categorias?aviso=categoria-desativada");
}

// ---------------------------------------------------------------- Contas

export async function criarContaAction(input: unknown): Promise<ActionResult> {
  const parsed = contaCriarSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const a = await acesso("/financas/contas");
  if (isFailure(a)) return a;

  const result = await criarConta(a, contaCriarPayload(parsed.data, currentCivilDate(new Date())));
  if (!result.ok) return actionErrorFromApi(result.error);
  refresh();
  return { ok: true, message: `Conta "${result.data.nome}" criada.`, data: undefined };
}

// ---------------------------------------------------------------- Lançamentos

const LANCAMENTO_400 =
  "A API recusou o lançamento. Confira se a conta está ativa, se a categoria está ativa e é do mesmo tipo e se o imóvel está vinculado à família.";

/** Cria (id = null) ou atualiza um lançamento. Em caso de sucesso, abre o detalhe. */
export async function salvarLancamentoAction(id: string | null, input: unknown): Promise<ActionResult> {
  if (id !== null && !UUID_RE.test(id)) return unavailable("Lançamento inválido.");
  const parsed = lancamentoSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  const a = await acesso(id ? `/financas/lancamentos/${id}/editar` : "/financas/lancamentos/novo");
  if (isFailure(a)) return a;

  if (id) {
    // O PUT do backend aceita qualquer mudança de situação; o PATCH /pagar recusa
    // cancelado (409). Aplicamos aqui, no servidor, a mesma regra do formulário:
    // cancelado é final (inclusive contra o caminho CANCELADO → PREVISTO → EFETIVADO).
    const atual = await buscarLancamento(a, id);
    if (!atual.ok) return actionErrorFromApi(atual.error, { not_found: "Lançamento não encontrado nesta família." });
    if (!transicaoPermitida(atual.data.status, parsed.data.status)) {
      return {
        ok: false,
        kind: "conflict",
        message: "Um lançamento cancelado não pode mudar de situação.",
        fieldErrors: { status: "Lançamento cancelado não pode mudar de situação." },
      };
    }
  }

  const body = lancamentoPayload(parsed.data);
  const result = id ? await atualizarLancamento(a, id, body) : await criarLancamento(a, body);
  if (!result.ok) {
    return actionErrorFromApi(result.error, {
      validation: LANCAMENTO_400,
      not_found: "Lançamento não encontrado nesta família.",
    });
  }
  redirect(`/financas/lancamentos/${result.data.id}?aviso=${id ? "editado" : "criado"}`);
}
