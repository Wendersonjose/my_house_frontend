import type { Cents } from "@/lib/money";

import { PRIORIDADES_MANUTENCAO, STATUS_MANUTENCAO, TIPOS_MANUTENCAO, type Manutencao, type PrioridadeManutencao, type StatusManutencao, type TipoManutencao } from "./types";

/**
 * Regras de apresentação, espelhando Manutencao.validarTransicao do backend.
 * O backend continua sendo a autoridade: uma transição recusada volta 409.
 */

export const ACOES_MANUTENCAO = ["cotacao", "aguardar", "iniciar", "concluir", "cancelar"] as const;
export type AcaoManutencao = (typeof ACOES_MANUTENCAO)[number];

export const DESTINO_DA_ACAO: Record<AcaoManutencao, StatusManutencao> = {
  cotacao: "EM_COTACAO",
  aguardar: "AGUARDANDO",
  iniciar: "EM_EXECUCAO",
  concluir: "CONCLUIDA",
  cancelar: "CANCELADA",
};

export const ROTULO_ACAO: Record<AcaoManutencao, string> = {
  cotacao: "Colocar em cotação",
  aguardar: "Colocar em espera",
  iniciar: "Iniciar execução",
  concluir: "Concluir manutenção",
  cancelar: "Cancelar manutenção",
};

/** Ações que exigem confirmação (encerram a manutenção). */
export const ACOES_COM_CONFIRMACAO: ReadonlySet<AcaoManutencao> = new Set(["concluir", "cancelar"]);

const TRANSICOES: Record<StatusManutencao, readonly StatusManutencao[]> = {
  PLANEJADA: ["EM_COTACAO", "AGUARDANDO", "EM_EXECUCAO", "CANCELADA"],
  EM_COTACAO: ["AGUARDANDO", "EM_EXECUCAO", "CANCELADA"],
  AGUARDANDO: ["EM_COTACAO", "EM_EXECUCAO", "CANCELADA"],
  EM_EXECUCAO: ["AGUARDANDO", "CONCLUIDA", "CANCELADA"],
  CONCLUIDA: [],
  CANCELADA: [],
};

export function transicaoPermitida(de: StatusManutencao, para: StatusManutencao): boolean {
  return TRANSICOES[de].includes(para);
}

/** Ações disponíveis para o status atual, na ordem do ciclo de vida. */
export function acoesPermitidas(status: StatusManutencao): AcaoManutencao[] {
  return ACOES_MANUTENCAO.filter((a) => transicaoPermitida(status, DESTINO_DA_ACAO[a]));
}

export const estaEncerrada = (status: StatusManutencao) => status === "CONCLUIDA" || status === "CANCELADA";
export const podeEditar = (status: StatusManutencao) => !estaEncerrada(status);

/** Data prevista anterior a hoje e ainda não concluída nem cancelada (datas civis, sem fuso). */
export function estaAtrasada(m: Pick<Manutencao, "status" | "dataPrevista">, hoje: string): boolean {
  return !estaEncerrada(m.status) && m.dataPrevista !== null && m.dataPrevista < hoje;
}

// ---------------------------------------------------------------- Indicadores

export type Indicadores = {
  total: number;
  porStatus: Record<StatusManutencao, number>;
  urgentesAbertas: number;
  atrasadas: number;
  /** Soma das estimativas das manutenções abertas (não encerradas). Não é valor pago. */
  estimadoAbertas: Cents;
  abertasSemEstimativa: number;
};

export function calcularIndicadores(lista: Manutencao[], hoje: string): Indicadores {
  const porStatus = Object.fromEntries(STATUS_MANUTENCAO.map((s) => [s, 0])) as Record<StatusManutencao, number>;
  let urgentesAbertas = 0;
  let atrasadas = 0;
  let estimadoAbertas = BigInt(0);
  let abertasSemEstimativa = 0;
  for (const m of lista) {
    porStatus[m.status] += 1;
    if (estaEncerrada(m.status)) continue;
    if (m.prioridade === "URGENTE") urgentesAbertas += 1;
    if (estaAtrasada(m, hoje)) atrasadas += 1;
    if (m.valorEstimado === null) abertasSemEstimativa += 1;
    else estimadoAbertas += m.valorEstimado;
  }
  return { total: lista.length, porStatus, urgentesAbertas, atrasadas, estimadoAbertas, abertasSemEstimativa };
}

// ---------------------------------------------------------------- Filtros e ordenação (locais)

export const ORDENACOES = ["recentes", "prevista", "prioridade", "valor", "titulo"] as const;
export type Ordenacao = (typeof ORDENACOES)[number];
export const ROTULO_ORDENACAO: Record<Ordenacao, string> = {
  recentes: "Mais recentes",
  prevista: "Data prevista",
  prioridade: "Prioridade",
  valor: "Maior valor estimado",
  titulo: "Título (A–Z)",
};

export type FiltrosManutencao = {
  q: string;
  imovelId: number | null;
  ambiente: string;
  tipo: TipoManutencao | null;
  prioridade: PrioridadeManutencao | null;
  status: StatusManutencao | null;
  atrasadas: boolean;
  ordem: Ordenacao;
  visao: "tabela" | "kanban";
};

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const deLista = <T extends string>(v: string, lista: readonly T[]): T | null => ((lista as readonly string[]).includes(v) ? (v as T) : null);

export function lerFiltros(p: Params): FiltrosManutencao {
  const imovel = one(p.imovel);
  return {
    q: one(p.q).slice(0, 150),
    imovelId: /^[1-9]\d{0,15}$/.test(imovel) ? Number(imovel) : null,
    ambiente: one(p.ambiente).slice(0, 100),
    tipo: deLista(one(p.tipo), TIPOS_MANUTENCAO),
    prioridade: deLista(one(p.prioridade), PRIORIDADES_MANUTENCAO),
    status: deLista(one(p.status), STATUS_MANUTENCAO),
    atrasadas: one(p.atrasadas) === "1",
    ordem: deLista(one(p.ordem), ORDENACOES) ?? "recentes",
    visao: one(p.visao) === "kanban" ? "kanban" : "tabela",
  };
}

export function temFiltro(f: FiltrosManutencao): boolean {
  return Boolean(f.q || f.imovelId !== null || f.ambiente || f.tipo || f.prioridade || f.status || f.atrasadas);
}

const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
const PESO_PRIORIDADE: Record<PrioridadeManutencao, number> = { URGENTE: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };

export function aplicarFiltros(lista: Manutencao[], f: FiltrosManutencao, hoje: string): Manutencao[] {
  const q = norm(f.q);
  const amb = norm(f.ambiente);
  const filtrada = lista.filter(
    (m) =>
      (!q || norm(m.titulo).includes(q)) &&
      (f.imovelId === null || m.imovelId === f.imovelId) &&
      (!amb || norm(m.ambiente ?? "") === amb) &&
      (!f.tipo || m.tipo === f.tipo) &&
      (!f.prioridade || m.prioridade === f.prioridade) &&
      (!f.status || m.status === f.status) &&
      (!f.atrasadas || estaAtrasada(m, hoje)),
  );
  return ordenar(filtrada, f.ordem);
}

export function ordenar(lista: Manutencao[], ordem: Ordenacao): Manutencao[] {
  const copia = [...lista];
  switch (ordem) {
    case "prevista":
      return copia.sort((a, b) => (a.dataPrevista ?? "9999-12-31").localeCompare(b.dataPrevista ?? "9999-12-31"));
    case "prioridade":
      return copia.sort((a, b) => PESO_PRIORIDADE[a.prioridade] - PESO_PRIORIDADE[b.prioridade]);
    case "valor":
      return copia.sort((a, b) => {
        const va = a.valorEstimado ?? BigInt(-1);
        const vb = b.valorEstimado ?? BigInt(-1);
        return va === vb ? 0 : va > vb ? -1 : 1;
      });
    case "titulo":
      return copia.sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR"));
    default:
      // A API já devolve por criadoEm desc.
      return copia;
  }
}

/** Ambientes distintos presentes na lista (para o filtro). */
export function ambientesDaLista(lista: Manutencao[]): string[] {
  return [...new Set(lista.map((m) => m.ambiente?.trim()).filter((a): a is string => Boolean(a)))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function filtrosParaQuery(f: FiltrosManutencao, sobrescrever: Partial<FiltrosManutencao> = {}): string {
  const v = { ...f, ...sobrescrever };
  const q = new URLSearchParams();
  if (v.q) q.set("q", v.q);
  if (v.imovelId !== null) q.set("imovel", String(v.imovelId));
  if (v.ambiente) q.set("ambiente", v.ambiente);
  if (v.tipo) q.set("tipo", v.tipo);
  if (v.prioridade) q.set("prioridade", v.prioridade);
  if (v.status) q.set("status", v.status);
  if (v.atrasadas) q.set("atrasadas", "1");
  if (v.ordem !== "recentes") q.set("ordem", v.ordem);
  if (v.visao === "kanban") q.set("visao", "kanban");
  return q.toString();
}
