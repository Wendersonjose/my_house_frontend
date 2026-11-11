import type { Cents } from "@/lib/money";

/**
 * Espelho de DadosDetalhamentoImovel (OpenAPI publicado). Valores monetários
 * e áreas ficam em centésimos inteiros (bigint): R$ 1.234,56 → 123456n e
 * 82,50 m² → 8250n. `null` significa "não informado" e nunca vira zero.
 */
export type Imovel = {
  id: number;
  descricao: string;
  tipoImovel: string | null;
  matricula: string | null;
  cnm: string | null;
  cartorio: string | null;
  cadastroMunicipal: string | null;
  logradouro: string | null;
  numero: string | null;
  cidade: string | null;
  uf: string | null;
  lote: string | null;
  quadra: string | null;
  loteamento: string | null;
  areaTerreno: Cents | null;
  areaConstruida: Cents | null;
  numeroHabiteSe: string | null;
  dataHabiteSe: string | null;
  valorImovel: Cents | null;
  valorFinanciado: Cents | null;
  valorEntrada: Cents | null;
  dataCompra: string | null;
  observacao: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA",
  "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
] as const;

export const TIPOS_IMOVEL_SUGERIDOS = ["Casa", "Apartamento", "Terreno", "Sala comercial", "Chácara", "Outro"] as const;
