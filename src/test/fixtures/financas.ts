/**
 * Fixtures FICTÍCIAS dos DTOs financeiros, escritas como o Jackson serializa
 * (BigDecimal como número, LocalDate como "AAAA-MM-DD", Instant ISO 8601).
 */
import { parseJsonPreservingNumbers } from "@/lib/api/json";

import { FAMILIA_FICTICIA } from "./resumo";

export { FAMILIA_FICTICIA };

export const USUARIO_ATUAL = "aaaaaaaa-0000-4000-8000-000000000001";
export const OUTRO_MEMBRO = "aaaaaaaa-0000-4000-8000-000000000009";

export const CAT_SALARIO = "c0000000-0000-4000-8000-000000000001";
export const CAT_MERCADO = "c0000000-0000-4000-8000-000000000002";
export const CAT_LUZ = "c0000000-0000-4000-8000-000000000003";
export const CONTA_CORRENTE = "d0000000-0000-4000-8000-000000000001";
export const CONTA_CARTEIRA = "d0000000-0000-4000-8000-000000000002";
export const LANC_PREVISTO = "e0000000-0000-4000-8000-000000000001";
export const LANC_EFETIVADO = "e0000000-0000-4000-8000-000000000002";
export const LANC_CANCELADO = "e0000000-0000-4000-8000-000000000003";

export const CATEGORIAS_JSON = `[
  {"id":"${CAT_LUZ}","nome":"Energia elétrica","tipo":"DESPESA","ativa":true},
  {"id":"${CAT_MERCADO}","nome":"Mercado","tipo":"DESPESA","ativa":true},
  {"id":"${CAT_SALARIO}","nome":"Salário","tipo":"RECEITA","ativa":true}
]`;

export const CONTAS_JSON = `[
  {"id":"${CONTA_CARTEIRA}","nome":"Carteira","tipo":"CARTEIRA","saldoInicial":0.00,"dataSaldoInicial":"2026-01-01","ativa":true},
  {"id":"${CONTA_CORRENTE}","nome":"Conta conjunta","tipo":"CORRENTE","saldoInicial":-150.75,"dataSaldoInicial":"2026-10-01","ativa":true}
]`;

const lanc = (o: Record<string, string>) =>
  `{"id":"${o.id}","familiaId":"${FAMILIA_FICTICIA}","autorUsuarioId":"${o.autor ?? USUARIO_ATUAL}","responsavelUsuarioId":"${o.autor ?? USUARIO_ATUAL}",` +
  `"contaId":"${CONTA_CORRENTE}","categoriaId":"${o.categoria}","imovelId":${o.imovel ?? "null"},"tipo":"${o.tipo}",` +
  `"descricao":"${o.descricao}","valor":${o.valor},"competencia":"${o.competencia}","vencimento":"${o.vencimento}",` +
  `"efetivadoEm":${o.efetivadoEm ? `"${o.efetivadoEm}"` : "null"},"status":"${o.status}","observacao":${o.observacao ? `"${o.observacao}"` : "null"},` +
  `"criadoEm":"2026-11-01T13:05:00.123456Z","atualizadoEm":"2026-11-02T01:30:00Z"}`;

export const LANCAMENTOS_ITENS = [
  lanc({ id: LANC_PREVISTO, categoria: CAT_LUZ, tipo: "DESPESA", descricao: "Conta de luz", valor: "189.90", competencia: "2026-11-01", vencimento: "2026-11-05", status: "PREVISTO", imovel: "7" }),
  lanc({ id: LANC_EFETIVADO, categoria: CAT_SALARIO, tipo: "RECEITA", descricao: "Salário", valor: "8400.00", competencia: "2026-11-01", vencimento: "2026-11-05", efetivadoEm: "2026-11-05", status: "EFETIVADO", autor: OUTRO_MEMBRO, observacao: "Depósito fictício" }),
  lanc({ id: LANC_CANCELADO, categoria: CAT_MERCADO, tipo: "DESPESA", descricao: "Compra cancelada", valor: "0.10", competencia: "2026-11-01", vencimento: "2026-11-20", status: "CANCELADO" }),
];

export const LANCAMENTOS_JSON = `[${LANCAMENTOS_ITENS.join(",")}]`;

export const lancamentoJson = (id: string) => LANCAMENTOS_ITENS.find((item) => item.includes(`"id":"${id}"`))!;

export const IMOVEIS_JSON = `[{"id":7,"descricao":"Apartamento fictício","valorImovel":350000.00},{"id":9,"descricao":"Terreno fictício","valorImovel":90000.00}]`;

export const json = (text: string) => parseJsonPreservingNumbers(text);
