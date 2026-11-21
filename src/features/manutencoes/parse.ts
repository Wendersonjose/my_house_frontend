import {
  DtoError,
  asArray,
  asObject,
  readEnum,
  readLong,
  readOptionalCents,
  readOptionalCivilDate,
  readOptionalInstant,
  readOptionalString,
  readString,
  readUuid,
  safeParse,
} from "@/lib/api/dto";
import type { JsonValue } from "@/lib/api/json";

import { PRIORIDADES_MANUTENCAO, STATUS_MANUTENCAO, TIPOS_MANUTENCAO, type Manutencao } from "./types";

function manutencao(v: JsonValue, familiaId: string): Manutencao {
  const o = asObject(v);
  const fid = readUuid(o, "familiaId");
  // Defesa adicional: nunca exibir manutenção de outra família.
  if (fid !== familiaId.toLowerCase()) throw new DtoError("manutenção de outra família");
  return {
    id: readUuid(o, "id"),
    familiaId: fid,
    imovelId: readLong(o, "imovelId"),
    autorUsuarioId: readUuid(o, "autorUsuarioId"),
    titulo: readString(o, "titulo"),
    descricao: readOptionalString(o, "descricao"),
    ambiente: readOptionalString(o, "ambiente"),
    tipo: readEnum(o, "tipo", TIPOS_MANUTENCAO),
    prioridade: readEnum(o, "prioridade", PRIORIDADES_MANUTENCAO),
    status: readEnum(o, "status", STATUS_MANUTENCAO),
    valorEstimado: readOptionalCents(o, "valorEstimado"),
    dataPrevista: readOptionalCivilDate(o, "dataPrevista"),
    dataInicio: readOptionalCivilDate(o, "dataInicio"),
    dataConclusao: readOptionalCivilDate(o, "dataConclusao"),
    observacao: readOptionalString(o, "observacao"),
    criadoEm: readOptionalInstant(o, "criadoEm"),
    atualizadoEm: readOptionalInstant(o, "atualizadoEm"),
  };
}

/** Retornam `null` quando a resposta não segue o contrato ou é de outra família. */
export const parseManutencao = (v: JsonValue | undefined, familiaId: string) => safeParse(() => manutencao(v ?? null, familiaId));
export const parseManutencoes = (v: JsonValue | undefined, familiaId: string) =>
  safeParse(() => asArray(v).map((item) => manutencao(item, familiaId)));
