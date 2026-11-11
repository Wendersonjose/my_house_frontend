import type { Cents } from "@/lib/money";

/**
 * Tipos espelhando os DTOs do Spring (my_house_api `main` = 994ab47):
 * TipoCategoria, TipoConta, StatusLancamento, DadosDetalhamentoCategoria,
 * DadosDetalhamentoConta e DadosDetalhamentoLancamento.
 */

export const TIPOS_CATEGORIA = ["RECEITA", "DESPESA"] as const;
export type TipoCategoria = (typeof TIPOS_CATEGORIA)[number];

export const TIPOS_CONTA = ["CORRENTE", "POUPANCA", "CARTEIRA", "INVESTIMENTO", "OUTRA"] as const;
export type TipoConta = (typeof TIPOS_CONTA)[number];

export const STATUS_LANCAMENTO = ["PREVISTO", "EFETIVADO", "CANCELADO"] as const;
export type StatusLancamento = (typeof STATUS_LANCAMENTO)[number];

export const ROTULO_TIPO_CATEGORIA: Record<TipoCategoria, string> = { RECEITA: "Receita", DESPESA: "Despesa" };

export const ROTULO_TIPO_CONTA: Record<TipoConta, string> = {
  CORRENTE: "Conta corrente",
  POUPANCA: "Poupança",
  CARTEIRA: "Carteira",
  INVESTIMENTO: "Investimento",
  OUTRA: "Outra",
};

export const ROTULO_STATUS_LANCAMENTO: Record<StatusLancamento, string> = {
  PREVISTO: "Previsto",
  EFETIVADO: "Efetivado",
  CANCELADO: "Cancelado",
};

export type Categoria = { id: string; nome: string; tipo: TipoCategoria; ativa: boolean };

/** O DTO de conta não informa o titular; não há como exibi-lo. */
export type Conta = {
  id: string;
  nome: string;
  tipo: TipoConta;
  /** Saldo na data informada. Não é o saldo bancário atual. */
  saldoInicial: Cents | null;
  dataSaldoInicial: string | null;
  ativa: boolean;
};

export type Lancamento = {
  id: string;
  familiaId: string;
  /** Quem registrou (definido pela API a partir do JWT). */
  autorUsuarioId: string;
  /** Quem responde pelo lançamento (hoje a API usa o autor). */
  responsavelUsuarioId: string;
  contaId: string;
  categoriaId: string;
  imovelId: number | null;
  tipo: TipoCategoria;
  descricao: string;
  valor: Cents;
  /** LocalDate; o frontend sempre envia o 1º dia do mês. */
  competencia: string;
  vencimento: string | null;
  efetivadoEm: string | null;
  status: StatusLancamento;
  observacao: string | null;
  criadoEm: string | null;
  atualizadoEm: string | null;
};

/** Item mínimo de imóvel autorizado (GET /imoveis) para seleção e filtro. */
export type ImovelResumo = { id: number; descricao: string };
