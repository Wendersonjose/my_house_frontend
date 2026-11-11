import "server-only";

import type { ApiError } from "@/lib/api/errors";

import { listarCategorias, listarContas, listarImoveisAutorizados, type Acesso } from "./api";
import type { Categoria, Conta, ImovelResumo } from "./types";

export type DadosApoio =
  | { ok: true; contas: Conta[]; categorias: Categoria[]; imoveis: ImovelResumo[] | null }
  | { ok: false; error: ApiError };

/**
 * Dados auxiliares de lançamentos, buscados em paralelo. Contas e categorias
 * são obrigatórias; imóveis são opcionais (falha vira `null` e o campo fica
 * indisponível, sem bloquear o restante).
 */
export async function carregarDadosApoio(a: Acesso): Promise<DadosApoio> {
  const [contas, categorias, imoveis] = await Promise.all([
    listarContas(a),
    listarCategorias(a),
    listarImoveisAutorizados(a.accessToken),
  ]);
  if (!contas.ok) return { ok: false, error: contas.error };
  if (!categorias.ok) return { ok: false, error: categorias.error };
  return { ok: true, contas: contas.data, categorias: categorias.data, imoveis: imoveis.ok ? imoveis.data : null };
}
