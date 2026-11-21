import type { Cents } from "@/lib/money";

/**
 * Espelho dos enums e de DadosDetalhamentoManutencao do backend
 * (my_house_api, branch feat/modulo-manutencoes, 3c78204). O campo `versao`
 * da entidade não é exposto pela API e nunca é enviado.
 */

export const TIPOS_MANUTENCAO = ["PREVENTIVA", "CORRETIVA", "REFORMA", "MELHORIA"] as const;
export type TipoManutencao = (typeof TIPOS_MANUTENCAO)[number];

export const PRIORIDADES_MANUTENCAO = ["BAIXA", "MEDIA", "ALTA", "URGENTE"] as const;
export type PrioridadeManutencao = (typeof PRIORIDADES_MANUTENCAO)[number];

export const STATUS_MANUTENCAO = ["PLANEJADA", "EM_COTACAO", "AGUARDANDO", "EM_EXECUCAO", "CONCLUIDA", "CANCELADA"] as const;
export type StatusManutencao = (typeof STATUS_MANUTENCAO)[number];

export const ROTULO_TIPO_MANUTENCAO: Record<TipoManutencao, string> = {
  PREVENTIVA: "Preventiva",
  CORRETIVA: "Corretiva",
  REFORMA: "Reforma",
  MELHORIA: "Melhoria",
};

export const ROTULO_PRIORIDADE: Record<PrioridadeManutencao, string> = {
  BAIXA: "Baixa",
  MEDIA: "Média",
  ALTA: "Alta",
  URGENTE: "Urgente",
};

export const ROTULO_STATUS_MANUTENCAO: Record<StatusManutencao, string> = {
  PLANEJADA: "Planejada",
  EM_COTACAO: "Em cotação",
  AGUARDANDO: "Aguardando",
  EM_EXECUCAO: "Em execução",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

export type Manutencao = {
  id: string;
  familiaId: string;
  imovelId: number;
  autorUsuarioId: string;
  titulo: string;
  descricao: string | null;
  ambiente: string | null;
  tipo: TipoManutencao;
  prioridade: PrioridadeManutencao;
  status: StatusManutencao;
  /** Estimativa informada no cadastro; não é valor pago. */
  valorEstimado: Cents | null;
  dataPrevista: string | null;
  /** Definidas pelo backend ao iniciar e concluir. */
  dataInicio: string | null;
  dataConclusao: string | null;
  observacao: string | null;
  criadoEm: string | null;
  atualizadoEm: string | null;
};

/** Sugestões do formulário; o backend aceita texto livre (até 100 caracteres). */
export const AMBIENTES_SUGERIDOS = [
  "Sala",
  "Cozinha",
  "Quarto do casal",
  "Quarto infantil",
  "Banheiro",
  "Corredor",
  "Garagem",
  "Área gourmet",
  "Área de serviço",
  "Quintal",
  "Fachada",
  "Telhado",
  "Outros",
] as const;
