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
  pagarLancamento,
  renomearCategoria,
  type Acesso,
} from "./api";
import { motivoBloqueio } from "./lancamentos";
import {
  categoriaCriarPayload,
  categoriaCriarSchema,
  categoriaRenomearPayload,
  categoriaRenomearSchema,
  contaCriarPayload,
  contaCriarSchema,
  lancamentoPayload,
  lancamentoSchema,
  pagamentoPayload,
  pagamentoSchema,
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
    // O PUT do backend aceita qualquer mudança. Aplicamos aqui, no servidor, a
    // regra do proprietário: só lançamento previsto é editado; efetivado e
    // cancelado são finais (o PUT nem é enviado).
    const atual = await buscarLancamento(a, id);
    if (!atual.ok) return actionErrorFromApi(atual.error, { not_found: "Lançamento não encontrado nesta família." });
    const motivo = motivoBloqueio(atual.data.status);
    if (motivo) return { ok: false, kind: "conflict", message: motivo, fieldErrors: { status: motivo } };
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

/**
 * Registra o pagamento (PATCH …/pagar): marca o lançamento como efetivado na
 * data informada. Só lançamento previsto pode ser pago; a situação atual é
 * consultada antes, porque a API regrava a data de um lançamento já pago.
 * Nenhum sucesso é exibido quando a API recusa a operação.
 */
/** Para onde voltar após o pagamento: lista fixa, nunca uma URL vinda do navegador. */
const DESTINOS_PAGAMENTO = { detalhe: null, pagamentos: "/pagamentos?aviso=pago" } as const;

export async function pagarLancamentoAction(id: string, input: unknown, destino?: unknown): Promise<ActionResult> {
  if (!UUID_RE.test(id)) return unavailable("Lançamento inválido.");
  const parsed = pagamentoSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error.issues);
  if (parsed.data.dataPagamento > currentCivilDate(new Date())) {
    const message = "A data do pagamento não pode ser futura.";
    return { ok: false, kind: "invalid_input", message, fieldErrors: { dataPagamento: message } };
  }
  const a = await acesso(`/financas/lancamentos/${id}`);
  if (isFailure(a)) return a;

  const atual = await buscarLancamento(a, id);
  if (!atual.ok) return actionErrorFromApi(atual.error, { not_found: "Lançamento não encontrado nesta família." });
  const motivo = motivoBloqueio(atual.data.status);
  if (motivo) return { ok: false, kind: "conflict", message: motivo, fieldErrors: {} };

  const result = await pagarLancamento(a, id, pagamentoPayload(parsed.data));
  if (!result.ok) {
    return actionErrorFromApi(result.error, {
      conflict: "A API recusou o pagamento: o lançamento já foi efetivado ou está cancelado. Nada foi alterado.",
      validation: "A API recusou a data do pagamento. Nada foi alterado.",
      not_found: "Lançamento não encontrado nesta família.",
    });
  }
  const volta = destino === "pagamentos" ? DESTINOS_PAGAMENTO.pagamentos : `/financas/lancamentos/${id}?aviso=pago`;
  redirect(volta);
}
