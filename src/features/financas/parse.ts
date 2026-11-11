import {
  asArray,
  asObject,
  readBoolean,
  readCents,
  readCivilDate,
  readEnum,
  readLong,
  readOptionalCents,
  readOptionalCivilDate,
  readOptionalInstant,
  readOptionalLong,
  readOptionalString,
  readString,
  readUuid,
  safeParse,
} from "@/lib/api/dto";
import type { JsonValue } from "@/lib/api/json";

import {
  STATUS_LANCAMENTO,
  TIPOS_CATEGORIA,
  TIPOS_CONTA,
  type Categoria,
  type Conta,
  type ImovelResumo,
  type Lancamento,
} from "./types";

function categoria(v: JsonValue): Categoria {
  const o = asObject(v);
  return {
    id: readUuid(o, "id"),
    nome: readString(o, "nome"),
    tipo: readEnum(o, "tipo", TIPOS_CATEGORIA),
    ativa: readBoolean(o, "ativa"),
  };
}

function conta(v: JsonValue): Conta {
  const o = asObject(v);
  return {
    id: readUuid(o, "id"),
    nome: readString(o, "nome"),
    tipo: readEnum(o, "tipo", TIPOS_CONTA),
    saldoInicial: readOptionalCents(o, "saldoInicial"),
    dataSaldoInicial: readOptionalCivilDate(o, "dataSaldoInicial"),
    ativa: readBoolean(o, "ativa"),
  };
}

function lancamento(v: JsonValue, familiaId: string): Lancamento {
  const o = asObject(v);
  const fid = readUuid(o, "familiaId");
  // Defesa adicional: nunca exibir um lançamento de outra família.
  if (fid !== familiaId.toLowerCase()) throw new Error("Lançamento de outra família na resposta");
  return {
    id: readUuid(o, "id"),
    familiaId: fid,
    autorUsuarioId: readUuid(o, "autorUsuarioId"),
    responsavelUsuarioId: readUuid(o, "responsavelUsuarioId"),
    contaId: readUuid(o, "contaId"),
    categoriaId: readUuid(o, "categoriaId"),
    imovelId: readOptionalLong(o, "imovelId"),
    tipo: readEnum(o, "tipo", TIPOS_CATEGORIA),
    descricao: readString(o, "descricao"),
    valor: readCents(o, "valor"),
    competencia: readCivilDate(o, "competencia"),
    vencimento: readOptionalCivilDate(o, "vencimento"),
    efetivadoEm: readOptionalCivilDate(o, "efetivadoEm"),
    status: readEnum(o, "status", STATUS_LANCAMENTO),
    observacao: readOptionalString(o, "observacao"),
    criadoEm: readOptionalInstant(o, "criadoEm"),
    atualizadoEm: readOptionalInstant(o, "atualizadoEm"),
  };
}

function imovelResumo(v: JsonValue): ImovelResumo {
  const o = asObject(v);
  return { id: readLong(o, "id"), descricao: readString(o, "descricao") };
}

/** Retornam `null` quando a resposta não segue o contrato. */
export const parseCategoria = (v: JsonValue | undefined) => safeParse(() => categoria(v ?? null));
export const parseCategorias = (v: JsonValue | undefined) => safeParse(() => asArray(v).map(categoria));
export const parseConta = (v: JsonValue | undefined) => safeParse(() => conta(v ?? null));
export const parseContas = (v: JsonValue | undefined) => safeParse(() => asArray(v).map(conta));
export const parseImoveisResumo = (v: JsonValue | undefined) => safeParse(() => asArray(v).map(imovelResumo));

export function parseLancamento(v: JsonValue | undefined, familiaId: string): Lancamento | null {
  try {
    return lancamento(v ?? null, familiaId);
  } catch {
    return null;
  }
}

export function parseLancamentos(v: JsonValue | undefined, familiaId: string): Lancamento[] | null {
  try {
    return asArray(v).map((item) => lancamento(item, familiaId));
  } catch {
    return null;
  }
}
