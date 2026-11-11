import { parseCompetencia, type Competencia } from "@/lib/dates";
import { centsToInputBR } from "@/lib/money";

import type { LancamentoFormValues } from "./schemas";
import { STATUS_LANCAMENTO, TIPOS_CATEGORIA, type Lancamento, type StatusLancamento, type TipoCategoria } from "./types";

/** Regras de apresentação de lançamentos (sem acesso à API). */

/** A API só informa UUIDs de autor e responsável; não há endpoint de membros com nomes. */
export function rotuloMembro(usuarioId: string, usuarioAtualId: string): string {
  return usuarioId.toLowerCase() === usuarioAtualId.toLowerCase() ? "Você" : "Outro membro da família";
}

/** Previsto com vencimento anterior a hoje (datas civis, comparação de texto AAAA-MM-DD). */
export function estaVencido(l: Pick<Lancamento, "status" | "vencimento">, hoje: string): boolean {
  return l.status === "PREVISTO" && l.vencimento !== null && l.vencimento < hoje;
}

// ---------------------------------------------------------------- Filtros

/**
 * Filtros da listagem:
 * - `mes` e `imovelId` são enviados à API (consulta no servidor);
 * - `tipo`, `status`, `contaId` e `categoriaId` são aplicados pelo frontend
 *   sobre a lista recebida (a API não tem esses parâmetros).
 */
export type FiltrosLancamentos = {
  mes: Competencia | null; // null = todas as competências
  imovelId: number | null;
  tipo: TipoCategoria | null;
  status: StatusLancamento | null;
  contaId: string | null;
  categoriaId: string | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuidOuNull = (v: string | undefined) => (v && UUID_RE.test(v) ? v.toLowerCase() : null);

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export function lerFiltros(params: Params, competenciaAtual: Competencia): FiltrosLancamentos {
  const mesRaw = one(params.mes);
  const imovelRaw = one(params.imovel);
  const tipoRaw = one(params.tipo);
  const statusRaw = one(params.status);
  return {
    mes: mesRaw === "todas" ? null : (parseCompetencia(mesRaw) ?? competenciaAtual),
    imovelId: imovelRaw && /^[1-9]\d{0,15}$/.test(imovelRaw) ? Number(imovelRaw) : null,
    tipo: TIPOS_CATEGORIA.includes(tipoRaw as TipoCategoria) ? (tipoRaw as TipoCategoria) : null,
    status: STATUS_LANCAMENTO.includes(statusRaw as StatusLancamento) ? (statusRaw as StatusLancamento) : null,
    contaId: uuidOuNull(one(params.conta)),
    categoriaId: uuidOuNull(one(params.categoria)),
  };
}

/** Há algum filtro aplicado só sobre a lista já carregada? */
export function temFiltroLocal(f: FiltrosLancamentos): boolean {
  return f.tipo !== null || f.status !== null || f.contaId !== null || f.categoriaId !== null;
}

export function filtrosParaQuery(f: FiltrosLancamentos): string {
  const q = new URLSearchParams();
  q.set("mes", f.mes ?? "todas");
  if (f.imovelId !== null) q.set("imovel", String(f.imovelId));
  if (f.tipo) q.set("tipo", f.tipo);
  if (f.status) q.set("status", f.status);
  if (f.contaId) q.set("conta", f.contaId);
  if (f.categoriaId) q.set("categoria", f.categoriaId);
  return q.toString();
}

export function aplicarFiltrosLocais(
  lista: Lancamento[],
  f: Partial<Pick<FiltrosLancamentos, "tipo" | "status" | "contaId" | "categoriaId">>,
): Lancamento[] {
  return lista.filter(
    (l) =>
      (!f.tipo || l.tipo === f.tipo) &&
      (!f.status || l.status === f.status) &&
      (!f.contaId || l.contaId.toLowerCase() === f.contaId) &&
      (!f.categoriaId || l.categoriaId.toLowerCase() === f.categoriaId),
  );
}

// ---------------------------------------------------------------- Regras de situação

/**
 * Regra do proprietário: só lançamento PREVISTO pode ser editado ou pago.
 * EFETIVADO não é editado (correções dependem de ajuste ou estorno, ainda
 * inexistentes) e CANCELADO é definitivo. A API ainda não aplica tudo isso
 * (docs/AUDITORIA_BACKEND_PENDENCIAS.md, BACK-002); aqui a regra vale na
 * interface e nas Server Actions.
 */
export const podeEditar = (status: StatusLancamento): boolean => status === "PREVISTO";
export const podePagar = podeEditar;

const MOTIVOS: Record<Exclude<StatusLancamento, "PREVISTO">, string> = {
  EFETIVADO:
    "Lançamento efetivado não pode ser editado nem pago de novo. Correções dependem de ajuste ou estorno, ainda não disponíveis.",
  CANCELADO: "Lançamento cancelado é definitivo: não pode ser editado, reativado nem pago.",
};

/** Por que editar e pagar estão bloqueados (null = liberados). */
export function motivoBloqueio(status: StatusLancamento): string | null {
  return status === "PREVISTO" ? null : MOTIVOS[status];
}

// ---------------------------------------------------------------- Formulário

export function valoresIniciais(l: Lancamento | null, competenciaAtual: Competencia): LancamentoFormValues {
  if (!l) {
    return {
      tipo: "DESPESA",
      descricao: "",
      valor: "",
      contaId: "",
      categoriaId: "",
      competencia: competenciaAtual,
      vencimento: "",
      status: "PREVISTO",
      efetivadoEm: "",
      imovelId: "",
      observacao: "",
    };
  }
  return {
    tipo: l.tipo,
    descricao: l.descricao,
    valor: centsToInputBR(l.valor),
    contaId: l.contaId,
    categoriaId: l.categoriaId,
    competencia: l.competencia.slice(0, 7),
    vencimento: l.vencimento ?? "",
    status: l.status,
    efetivadoEm: l.efetivadoEm ?? "",
    imovelId: l.imovelId === null ? "" : String(l.imovelId),
    observacao: l.observacao ?? "",
  };
}

/**
 * Situações permitidas no formulário. Um lançamento cancelado não muda de
 * situação: permitir CANCELADO → PREVISTO abriria o caminho
 * CANCELADO → PREVISTO → EFETIVADO, contornando a regra do PATCH /pagar
 * (409 para cancelado). A reativação depende de decisão de negócio no
 * backend (docs/AUDITORIA_BACKEND_PENDENCIAS.md).
 */
export function statusPermitidos(statusOriginal: StatusLancamento | null): StatusLancamento[] {
  return statusOriginal === "CANCELADO" ? ["CANCELADO"] : [...STATUS_LANCAMENTO];
}

/** Regra aplicada também na Server Action, antes do PUT. */
export function transicaoPermitida(de: StatusLancamento, para: StatusLancamento): boolean {
  return statusPermitidos(de).includes(para);
}
