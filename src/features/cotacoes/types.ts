import type { Cents } from "@/lib/money";
import type { Milesimos } from "@/lib/quantidade";

/**
 * Espelho dos DTOs de cotações e fornecedores do backend (my_house_api,
 * main 6585d02, Flyway V10/V11). Uma manutenção pode ter várias cotações
 * selecionadas ao mesmo tempo. Cotação selecionada não é despesa paga,
 * compra efetivada nem contrato fechado.
 */

/** DadosListagemCotacao (sem familiaId e sem itens). */
export type CotacaoResumo = {
  id: string;
  manutencaoId: string;
  fornecedorId: string;
  /** null se a API não encontrar o nome (não deveria ocorrer). */
  nomeFornecedor: string | null;
  numeroOrcamento: string | null;
  dataCotacao: string;
  /** Soma dos subtotais, calculada pela API. */
  valorTotal: Cents;
  selecionada: boolean;
};

/** DadosDetalhamentoCotacaoItem. */
export type CotacaoItem = {
  id: string;
  descricao: string;
  marca: string | null;
  unidade: string;
  quantidade: Milesimos;
  valorUnitario: Cents;
  /** ROUND(quantidade × valor unitário, 2), coluna gerada no banco. */
  subtotal: Cents;
};

/** DadosDetalhamentoCotacao. */
export type Cotacao = CotacaoResumo & {
  familiaId: string;
  observacao: string | null;
  criadoEm: string | null;
  atualizadoEm: string | null;
  itens: CotacaoItem[];
};

/** DadosDetalhamentoFornecedor. A API não tem edição nem exclusão de fornecedor. */
export type Fornecedor = {
  id: string;
  familiaId: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  observacao: string | null;
};

/** Sugestões; o backend aceita qualquer unidade com até 20 caracteres. */
export const UNIDADES_SUGERIDAS = [
  { valor: "UN", rotulo: "Unidade" },
  { valor: "LOTE", rotulo: "Lote" },
  { valor: "SERV", rotulo: "Serviço" },
  { valor: "KG", rotulo: "Quilograma" },
  { valor: "M", rotulo: "Metro" },
  { valor: "M2", rotulo: "Metro quadrado" },
  { valor: "M3", rotulo: "Metro cúbico" },
  { valor: "L", rotulo: "Litro" },
] as const;
