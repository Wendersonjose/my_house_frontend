import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";

import { invalidResponseError, type ApiError } from "@/lib/api/errors";
import { springRequest, type ApiResult } from "@/lib/api/spring-client";

import { escolherFamilia, parseFamiliasMinhas, type FamiliaVinculada } from "./selecao";

export { imoveisComoOpcao, podeAlterarImoveis, rotuloPapel } from "./selecao";

/**
 * Ponto único de resolução da família usada nas chamadas ao Spring.
 *
 * 1. `GET /familias/minhas` com o JWT do usuário (somente no servidor): a API
 *    devolve apenas os vínculos ATIVOS do usuário do token.
 * 2. A preferência fica num cookie httpOnly (`COOKIE_FAMILIA`) e só é aceita
 *    se estiver na lista devolvida pela API; caso contrário é ignorada.
 * 3. Uma família → seleção automática; várias sem preferência válida → o
 *    usuário escolhe; nenhuma → estado vazio, sem dados e sem autorização.
 *
 * A seleção NUNCA substitui a autorização do Spring, que confere o vínculo em
 * cada requisição (403 sem vínculo).
 */

export const COOKIE_FAMILIA = "mc-familia";

export type FamiliaAtual = { familiaId: string; nome: string | null; papel: string | null };

export type FamilyContext =
  | { status: "selecionada"; familia: FamiliaAtual; familias: FamiliaVinculada[]; automatica: boolean }
  | { status: "escolher"; familias: FamiliaVinculada[] }
  | { status: "nenhuma" }
  | { status: "erro"; error: ApiError };

export async function listarMinhasFamilias(accessToken: string): Promise<ApiResult<FamiliaVinculada[]>> {
  const result = await springRequest({ method: "GET", path: "/familias/minhas", accessToken });
  if (!result.ok) return result;
  const familias = parseFamiliasMinhas(result.data);
  if (familias === null) return { ok: false, error: invalidResponseError(result.status) };
  return { ok: true, data: familias, status: result.status };
}

/** Regra pura (testável): lista da API + preferência → contexto. */
export function contextoDaLista(familias: FamiliaVinculada[], preferida: string | null): FamilyContext {
  let escolha = escolherFamilia(familias, preferida);
  // Preferência fora da lista (vínculo encerrado ou cookie adulterado): ignorada.
  if (escolha.status === "negada") escolha = escolherFamilia(familias, null);
  switch (escolha.status) {
    case "selecionada": {
      const f = familias.find((x) => x.familiaId === escolha.familiaId)!;
      return { status: "selecionada", familia: { familiaId: f.familiaId, nome: f.nome, papel: f.papel }, familias, automatica: escolha.automatica };
    }
    case "escolher":
      return { status: "escolher", familias };
    default:
      return { status: "nenhuma" };
  }
}

/** Uma consulta por requisição (React `cache`), mesmo com várias chamadas na página. */
export const resolveFamilyContext = cache(async (accessToken: string): Promise<FamilyContext> => {
  const result = await listarMinhasFamilias(accessToken);
  if (!result.ok) return { status: "erro", error: result.error };
  const preferida = (await cookies()).get(COOKIE_FAMILIA)?.value ?? null;
  return contextoDaLista(result.data, preferida);
});
