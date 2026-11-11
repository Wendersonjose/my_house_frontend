/**
 * Regra de escolha de família, pronta para quando `GET /familias/minhas`
 * for publicado. Não chama a API: recebe a lista já validada (vinda do
 * Spring, com o JWT do usuário) e a preferência guardada no servidor.
 *
 * Integração prevista (somente em `resolveFamilyContext`):
 *   1. buscar as famílias do usuário com o token da sessão;
 *   2. aplicar `escolherFamilia` com a preferência (cookie httpOnly);
 *   3. o Spring continua autorizando cada requisição (403 sem vínculo).
 * Nenhuma escolha do navegador é aceita sem estar na lista da API.
 */

import { asArray, asObject, readOptionalString, readUuid, safeParse } from "@/lib/api/dto";
import type { JsonValue } from "@/lib/api/json";

export type FamiliaVinculada = {
  familiaId: string;
  nome: string | null;
  papel: string | null;
  ativa: boolean;
};

export type EscolhaFamilia =
  | { status: "selecionada"; familiaId: string; automatica: boolean }
  | { status: "escolher"; opcoes: FamiliaVinculada[] }
  | { status: "nenhuma" }
  | { status: "negada" };

export function escolherFamilia(familias: FamiliaVinculada[], preferida: string | null): EscolhaFamilia {
  const ativas = familias.filter((f) => f.ativa);
  if (ativas.length === 0) return { status: "nenhuma" };
  if (preferida) {
    const alvo = ativas.find((f) => f.familiaId.toLowerCase() === preferida.toLowerCase());
    // Preferência que não está entre os vínculos ativos: nunca é usada.
    return alvo ? { status: "selecionada", familiaId: alvo.familiaId, automatica: false } : { status: "negada" };
  }
  if (ativas.length === 1) return { status: "selecionada", familiaId: ativas[0].familiaId, automatica: true };
  return { status: "escolher", opcoes: ativas };
}

/**
 * Leitor da resposta de `GET /familias/minhas` no formato do commit local do
 * backend (`DadosFamiliaUsuario { id, nome, papel }`, só vínculos ativos).
 * O endpoint ainda NÃO está no OpenAPI publicado: este leitor não é chamado
 * por nenhuma tela até a publicação ser confirmada.
 */
export function parseFamiliasMinhas(v: JsonValue | undefined): FamiliaVinculada[] | null {
  return safeParse(() =>
    asArray(v).map((item) => {
      const o = asObject(item);
      return { familiaId: readUuid(o, "id"), nome: readOptionalString(o, "nome"), papel: readOptionalString(o, "papel"), ativa: true };
    }),
  );
}

/**
 * Imóveis podem ser alterados quando o usuário é ADMIN em TODAS as suas
 * famílias: `GET /imoveis` não informa a família de cada imóvel (BACK-003),
 * então só assim o papel vale para qualquer imóvel da lista. A API publicada
 * não exige ADMIN no PATCH (BACK-004); esta é a regra do proprietário.
 */
export function podeAlterarImoveis(familias: FamiliaVinculada[]): boolean {
  return familias.length > 0 && familias.every((f) => f.papel === "ADMIN");
}

/**
 * Imóveis só aparecem como opção (lançamentos, documentos, filtros) quando o
 * usuário tem uma única família: com várias, a lista da API mistura imóveis
 * de famílias diferentes sem identificá-las.
 */
export function imoveisComoOpcao(familias: FamiliaVinculada[]): boolean {
  return familias.length === 1;
}

export const ROTULO_PAPEL: Record<string, string> = { ADMIN: "Administrador", MEMBRO: "Membro" };
export const rotuloPapel = (papel: string | null) => (papel ? (ROTULO_PAPEL[papel] ?? papel) : "Papel não informado");
