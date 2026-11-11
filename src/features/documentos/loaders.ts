import "server-only";

import { listarImoveisAutorizados, listarLancamentos, type Acesso } from "@/features/financas/api";
import { formatCompetencia, type Competencia } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

import type { NomesVinculo } from "./components/documentos-lista";
import type { Opcao } from "./components/documento-envio-form";

export type ApoioDocumentos = {
  nomes: NomesVinculo;
  imoveis: Opcao<number>[] | null;
  lancamentos: Opcao<string>[];
};

/**
 * Nomes para os vínculos. Falhas aqui não bloqueiam a tela: o vínculo
 * aparece pelo identificador e o campo correspondente fica indisponível.
 * GET /imoveis mistura famílias; o Spring recusa (404) imóvel de outra família.
 */
export async function carregarApoioDocumentos(a: Acesso): Promise<ApoioDocumentos> {
  const [imoveis, lancamentos] = await Promise.all([listarImoveisAutorizados(a.accessToken), listarLancamentos(a, { mes: null, imovelId: null })]);
  const listaImoveis = imoveis.ok ? imoveis.data : null;
  const listaLanc = lancamentos.ok ? lancamentos.data.filter((l) => l.status !== "CANCELADO") : [];
  return {
    nomes: {
      imoveis: new Map((listaImoveis ?? []).map((i) => [i.id, i.descricao])),
      lancamentos: new Map((lancamentos.ok ? lancamentos.data : []).map((l) => [l.id, l.descricao])),
    },
    imoveis: listaImoveis?.map((i) => ({ id: i.id, rotulo: i.descricao })) ?? null,
    lancamentos: listaLanc.map((l) => ({
      id: l.id,
      rotulo: `${l.descricao} · ${formatCompetencia(l.competencia.slice(0, 7) as Competencia)} · ${formatBRL(l.valor)}`,
    })),
  };
}
