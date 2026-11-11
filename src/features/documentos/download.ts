import type { ApiErrorKind } from "@/lib/api/errors";

import { FORMATOS_ACEITOS } from "./types";

/**
 * Regras do download autenticado (route handler). Separadas para teste.
 * A URL de retorno leva apenas um código fixo, nunca dados do arquivo.
 */

const FALHAS = {
  acesso: "Sua conta não tem acesso a este documento. Nenhum arquivo foi baixado.",
  "nao-encontrado": "O arquivo não foi encontrado. Ele pode ter sido excluído.",
  formato: "A API devolveu um formato de arquivo inesperado; o download foi bloqueado.",
  indisponivel: "Não foi possível baixar o arquivo agora. Tente novamente em instantes.",
} as const;

export type CodigoFalhaDownload = keyof typeof FALHAS;

export function falhaDownload(raw: string | string[] | undefined): string | null {
  return typeof raw === "string" && raw in FALHAS ? FALHAS[raw as CodigoFalhaDownload] : null;
}

export function codigoFalha(kind: ApiErrorKind): CodigoFalhaDownload {
  if (kind === "forbidden") return "acesso";
  if (kind === "not_found") return "nao-encontrado";
  return "indisponivel";
}

/** Só PDF, JPEG e PNG chegam ao navegador, sempre como anexo. */
export function tipoPermitido(contentType: string | null): string | null {
  const base = (contentType ?? "").split(";")[0].trim().toLowerCase();
  return base in FORMATOS_ACEITOS ? base : null;
}

/** Reaproveita o nome do Spring só se for um anexo; senão usa um nome neutro. */
export function disposicaoSegura(header: string | null, id: string): string {
  if (header && /^attachment\s*;/i.test(header) && !/[\r\n]/.test(header)) return header;
  return `attachment; filename="documento-${id}"`;
}
