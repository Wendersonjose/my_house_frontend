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
