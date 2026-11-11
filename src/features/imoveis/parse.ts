import {
  asArray,
  asObject,
  readLong,
  readOptionalCents,
  readOptionalCivilDate,
  readOptionalInstant,
  readOptionalString,
  readString,
  safeParse,
  type JsonObject,
} from "@/lib/api/dto";
import type { JsonValue } from "@/lib/api/json";

import type { Imovel } from "./types";

const texto = (o: JsonObject, k: string) => {
  const v = readOptionalString(o, k);
  return v === null || v.trim() === "" ? null : v;
};

function imovel(v: JsonValue): Imovel {
  const o = asObject(v);
  return {
    id: readLong(o, "id"),
    descricao: readString(o, "descricao"),
    tipoImovel: texto(o, "tipoImovel"),
    matricula: texto(o, "matricula"),
    cnm: texto(o, "cnm"),
    cartorio: texto(o, "cartorio"),
    cadastroMunicipal: texto(o, "cadastroMunicipal"),
    logradouro: texto(o, "logradouro"),
    numero: texto(o, "numero"),
    cidade: texto(o, "cidade"),
    uf: texto(o, "uf")?.trim().toUpperCase() ?? null,
    lote: texto(o, "lote"),
    quadra: texto(o, "quadra"),
    loteamento: texto(o, "loteamento"),
    areaTerreno: readOptionalCents(o, "areaTerreno"),
    areaConstruida: readOptionalCents(o, "areaConstruida"),
    numeroHabiteSe: texto(o, "numeroHabiteSe"),
    dataHabiteSe: readOptionalCivilDate(o, "dataHabiteSe"),
    valorImovel: readOptionalCents(o, "valorImovel"),
    valorFinanciado: readOptionalCents(o, "valorFinanciado"),
    valorEntrada: readOptionalCents(o, "valorEntrada"),
    dataCompra: readOptionalCivilDate(o, "dataCompra"),
    observacao: texto(o, "observacao"),
    createdAt: readOptionalInstant(o, "createdAt"),
    updatedAt: readOptionalInstant(o, "updatedAt"),
  };
}

/** Retornam `null` quando a resposta não segue o contrato. */
export const parseImovel = (v: JsonValue | undefined) => safeParse(() => imovel(v ?? null));
export const parseImoveis = (v: JsonValue | undefined) => safeParse(() => asArray(v).map(imovel));
