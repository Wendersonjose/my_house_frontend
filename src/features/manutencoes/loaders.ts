import "server-only";

import { listarImoveisAutorizados, type Acesso } from "@/features/financas/api";
import { MOTIVO_VARIAS_FAMILIAS } from "@/features/financas/loaders";
import { imoveisComoOpcao, type FamiliaVinculada } from "@/lib/family/selecao";

export type ImoveisManutencao = {
  /** Nomes para exibição (todas as famílias do usuário: só para rotular registros da família atual). */
  nomes: Map<number, string>;
  /** Opções do formulário e do filtro; null quando não há como garantir que são da família atual. */
  opcoes: { id: number; nome: string }[] | null;
  motivo: string | null;
};

/**
 * GET /imoveis devolve imóveis de todas as famílias do usuário sem
 * identificá-las (BACK-003). Com uma família, a lista é dela; com várias,
 * nenhum imóvel é oferecido como opção. O backend recusa (400) imóvel de
 * outra família no cadastro.
 */
export async function carregarImoveisManutencao(a: Acesso & { familias?: FamiliaVinculada[] }): Promise<ImoveisManutencao> {
  const r = await listarImoveisAutorizados(a.accessToken);
  const nomes = new Map((r.ok ? r.data : []).map((i) => [i.id, i.descricao]));
  if (!r.ok) return { nomes, opcoes: null, motivo: "Não foi possível consultar os imóveis." };
  if (a.familias && !imoveisComoOpcao(a.familias)) return { nomes, opcoes: null, motivo: MOTIVO_VARIAS_FAMILIAS };
  return { nomes, opcoes: r.data.map((i) => ({ id: i.id, nome: i.descricao })), motivo: null };
}

/** Manutenção de imóvel fora da lista recebida: nome neutro. */
export const nomeDoImovel = (nomes: Map<number, string>, id: number) => nomes.get(id) ?? `Imóvel #${id}`;
