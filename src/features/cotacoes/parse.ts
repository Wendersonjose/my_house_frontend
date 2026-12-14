import {
  DtoError,
  asArray,
  asObject,
  readBoolean,
  readCents,
  readCivilDate,
  readOptionalInstant,
  readOptionalString,
  readString,
  readUuid,
  safeParse,
  type JsonObject,
} from "@/lib/api/dto";
import { DecimalLiteral, type JsonValue } from "@/lib/api/json";
import { decimalToMilesimos, type Milesimos } from "@/lib/quantidade";

import type { Cotacao, CotacaoItem, CotacaoResumo, Fornecedor } from "./types";

/**
 * Leitura estrita dos DTOs. Qualquer desvio do contrato descarta a resposta
 * inteira (nada parcial na tela). Como defesa adicional ao backend, recusa
 * registros de outra família ou de outra manutenção.
 */

function readQuantidade(o: JsonObject, key: string): Milesimos {
  const v = o[key];
  const source = v instanceof DecimalLiteral ? v.source : null;
  const q = source === null ? null : decimalToMilesimos(source);
  if (q === null) throw new DtoError(`${key}: decimal com até 3 casas esperado`);
  return q;
}

function resumo(o: JsonObject, manutencaoId: string): CotacaoResumo {
  const mid = readUuid(o, "manutencaoId");
  if (mid !== manutencaoId.toLowerCase()) throw new DtoError("cotação de outra manutenção");
  return {
    id: readUuid(o, "id"),
    manutencaoId: mid,
    fornecedorId: readUuid(o, "fornecedorId"),
    nomeFornecedor: readOptionalString(o, "nomeFornecedor"),
    numeroOrcamento: readOptionalString(o, "numeroOrcamento"),
    dataCotacao: readCivilDate(o, "dataCotacao"),
    valorTotal: readCents(o, "valorTotal"),
    selecionada: readBoolean(o, "selecionada"),
  };
}

function item(v: JsonValue): CotacaoItem {
  const o = asObject(v);
  return {
    id: readUuid(o, "id"),
    descricao: readString(o, "descricao"),
    marca: readOptionalString(o, "marca"),
    unidade: readString(o, "unidade"),
    quantidade: readQuantidade(o, "quantidade"),
    valorUnitario: readCents(o, "valorUnitario"),
    subtotal: readCents(o, "subtotal"),
  };
}

function cotacao(v: JsonValue, familiaId: string, manutencaoId: string): Cotacao {
  const o = asObject(v);
  const fid = readUuid(o, "familiaId");
  if (fid !== familiaId.toLowerCase()) throw new DtoError("cotação de outra família");
  return {
    ...resumo(o, manutencaoId),
    familiaId: fid,
    observacao: readOptionalString(o, "observacao"),
    criadoEm: readOptionalInstant(o, "criadoEm"),
    atualizadoEm: readOptionalInstant(o, "atualizadoEm"),
    itens: asArray(o.itens).map(item),
  };
}

function fornecedor(v: JsonValue, familiaId: string): Fornecedor {
  const o = asObject(v);
  const fid = readUuid(o, "familiaId");
  if (fid !== familiaId.toLowerCase()) throw new DtoError("fornecedor de outra família");
  return {
    id: readUuid(o, "id"),
    familiaId: fid,
    nome: readString(o, "nome"),
    telefone: readOptionalString(o, "telefone"),
    email: readOptionalString(o, "email"),
    observacao: readOptionalString(o, "observacao"),
  };
}

/** Retornam `null` quando a resposta sai do contrato. */
export const parseCotacoes = (v: JsonValue | undefined, manutencaoId: string) =>
  safeParse(() => asArray(v).map((x) => resumo(asObject(x), manutencaoId)));
export const parseCotacao = (v: JsonValue | undefined, familiaId: string, manutencaoId: string) =>
  safeParse(() => cotacao(v ?? null, familiaId, manutencaoId));
export const parseFornecedores = (v: JsonValue | undefined, familiaId: string) =>
  safeParse(() => asArray(v).map((x) => fornecedor(x, familiaId)));
export const parseFornecedor = (v: JsonValue | undefined, familiaId: string) => safeParse(() => fornecedor(v ?? null, familiaId));
