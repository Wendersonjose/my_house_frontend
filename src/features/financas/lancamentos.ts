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
 * - `tipo` e `status` são aplicados pelo frontend sobre a lista recebida.
 */
export type FiltrosLancamentos = {
  mes: Competencia | null; // null = todas as competências
  imovelId: number | null;
  tipo: TipoCategoria | null;
  status: StatusLancamento | null;
};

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
  };
}

export function filtrosParaQuery(f: FiltrosLancamentos): string {
  const q = new URLSearchParams();
  q.set("mes", f.mes ?? "todas");
  if (f.imovelId !== null) q.set("imovel", String(f.imovelId));
  if (f.tipo) q.set("tipo", f.tipo);
  if (f.status) q.set("status", f.status);
  return q.toString();
}

export function aplicarFiltrosLocais(lista: Lancamento[], f: Pick<FiltrosLancamentos, "tipo" | "status">): Lancamento[] {
  return lista.filter((l) => (!f.tipo || l.tipo === f.tipo) && (!f.status || l.status === f.status));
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
