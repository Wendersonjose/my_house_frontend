import "server-only";

import type { ApiError } from "@/lib/api/errors";

import { listarCategorias, listarContas, listarImoveisAutorizados, type Acesso } from "./api";
import { imoveisComoOpcao, type FamiliaVinculada } from "@/lib/family/selecao";

import type { Categoria, Conta, ImovelResumo } from "./types";

export type DadosApoio =
  | { ok: true; contas: Conta[]; categorias: Categoria[]; imoveis: ImovelResumo[] | null; motivoImoveis: string | null }
  | { ok: false; error: ApiError };

/**
 * Dados auxiliares de lançamentos, buscados em paralelo. Contas e categorias
 * são obrigatórias; imóveis são opcionais (falha vira `null` e o campo fica
 * indisponível, sem bloquear o restante).
 */
export const MOTIVO_VARIAS_FAMILIAS =
  "Indisponível para quem participa de mais de uma família: a API lista imóveis de todas elas sem indicar a família de cada um.";

/**
 * Com mais de uma família, imóveis não são oferecidos como opção (formulário
 * e filtro): GET /imoveis mistura as famílias do usuário (BACK-003).
 */
export async function carregarDadosApoio(a: Acesso & { familias?: FamiliaVinculada[] }): Promise<DadosApoio> {
  const [contas, categorias, imoveis] = await Promise.all([
    listarContas(a),
    listarCategorias(a),
    listarImoveisAutorizados(a.accessToken),
  ]);
  if (!contas.ok) return { ok: false, error: contas.error };
  if (!categorias.ok) return { ok: false, error: categorias.error };
  if (a.familias && !imoveisComoOpcao(a.familias)) {
    return { ok: true, contas: contas.data, categorias: categorias.data, imoveis: null, motivoImoveis: MOTIVO_VARIAS_FAMILIAS };
  }
  return {
    ok: true,
    contas: contas.data,
    categorias: categorias.data,
    imoveis: imoveis.ok ? imoveis.data : null,
    motivoImoveis: imoveis.ok ? null : "Não foi possível consultar os imóveis autorizados.",
  };
}
