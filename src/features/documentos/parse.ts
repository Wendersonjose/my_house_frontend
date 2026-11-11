import {
  asArray,
  asObject,
  readOptionalInstant,
  readOptionalLong,
  readOptionalUuid,
  readString,
  readUuid,
  safeParse,
  DtoError,
} from "@/lib/api/dto";
import type { JsonValue } from "@/lib/api/json";

import type { Documento } from "./types";

function documento(v: JsonValue, familiaId: string): Documento {
  const o = asObject(v);
  const fid = readUuid(o, "familiaId");
  // Defesa adicional: nunca exibir documento de outra família.
  if (fid !== familiaId.toLowerCase()) throw new DtoError("documento de outra família");
  return {
    id: readUuid(o, "id"),
    familiaId: fid,
    autorUsuarioId: readUuid(o, "autorUsuarioId"),
    imovelId: readOptionalLong(o, "imovelId"),
    lancamentoId: readOptionalUuid(o, "lancamentoId"),
    tipoDocumento: readString(o, "tipoDocumento"),
    descricao: readString(o, "descricao"),
    nomeOriginal: readString(o, "nomeOriginal"),
    mimeType: readString(o, "mimeType"),
    tamanhoBytes: readOptionalLong(o, "tamanhoBytes"),
    criadoEm: readOptionalInstant(o, "criadoEm"),
  };
}

export const parseDocumento = (v: JsonValue | undefined, familiaId: string) => safeParse(() => documento(v ?? null, familiaId));
export const parseDocumentos = (v: JsonValue | undefined, familiaId: string) =>
  safeParse(() => asArray(v).map((d) => documento(d, familiaId)));
