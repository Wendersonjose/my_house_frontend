import "server-only";

import { apiPath, springRequest, type ApiResult } from "@/lib/api/spring-client";
import { invalidResponseError } from "@/lib/api/errors";

import { parseResumoList } from "./parse";
import type { ResumoCompetencia } from "./types";

/**
 * GET /familias/{familiaId}/financas/resumo
 * Contrato: ResumoCompetenciaController (meu-imovel-api, b5a7abf). O
 * controller não recebe mês; a seleção de competência é feita no frontend.
 */
export async function fetchResumoCompetencias(
  familiaId: string,
  accessToken: string,
): Promise<ApiResult<ResumoCompetencia[]>> {
  const result = await springRequest({
    method: "GET",
    path: apiPath`/familias/${familiaId}/financas/resumo`,
    accessToken,
  });
  if (!result.ok) return result;
  const resumos = parseResumoList(result.data, familiaId);
  if (!resumos) return { ok: false, error: invalidResponseError(result.status) };
  return { ok: true, data: resumos, status: result.status };
}
