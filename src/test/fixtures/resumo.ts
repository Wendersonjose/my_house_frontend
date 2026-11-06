/**
 * Fixtures FICTÍCIAS do contrato GET /familias/{familiaId}/financas/resumo.
 * Os números são escritos como no JSON do Spring (BigDecimal → número JSON).
 */

export const FAMILIA_FICTICIA = "11111111-1111-4111-8111-111111111111";
export const OUTRA_FAMILIA = "99999999-9999-4999-8999-999999999999";

export const RESUMO_JSON = `[
  {"familiaId":"${FAMILIA_FICTICIA}","mesReferencia":"2026-11-01","receitasEfetivadas":0.00,"despesasEfetivadas":1250.10,"receitasPrevistas":8400.00,"despesasPrevistas":3120.45},
  {"familiaId":"${FAMILIA_FICTICIA}","mesReferencia":"2026-10-01","receitasEfetivadas":8400.00,"despesasEfetivadas":5320.33,"receitasPrevistas":0.00,"despesasPrevistas":180.00},
  {"familiaId":"${FAMILIA_FICTICIA}","mesReferencia":"2026-08-01","receitasEfetivadas":0.10,"despesasEfetivadas":0.20,"receitasPrevistas":0.00,"despesasPrevistas":0.00}
]`;

export const RESUMO_VAZIO_JSON = "[]";
