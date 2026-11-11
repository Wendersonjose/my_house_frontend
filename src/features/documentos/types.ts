/**
 * Espelho de DadosDetalhamentoDocumento (OpenAPI publicado). O documento tem
 * exatamente um vínculo: imóvel OU lançamento (regra do DocumentoService).
 */
export type Documento = {
  id: string;
  familiaId: string;
  autorUsuarioId: string;
  imovelId: number | null;
  lancamentoId: string | null;
  tipoDocumento: string;
  descricao: string;
  nomeOriginal: string;
  mimeType: string;
  tamanhoBytes: number | null;
  criadoEm: string | null;
};

/**
 * A API aceita qualquer código no formato [A-Z][A-Z0-9_]{0,39}; esta é a
 * lista oferecida no formulário. Códigos fora dela são exibidos como vieram.
 */
export const TIPOS_DOCUMENTO = {
  CONTRATO: "Contrato",
  ESCRITURA: "Escritura",
  MATRICULA: "Matrícula",
  IPTU: "IPTU",
  HABITE_SE: "Habite-se",
  PROJETO: "Projeto ou planta",
  COMPROVANTE_PAGAMENTO: "Comprovante de pagamento",
  BOLETO: "Boleto",
  NOTA_FISCAL: "Nota fiscal",
  RECIBO: "Recibo",
  OUTRO: "Outro",
} as const;

export const TIPO_DOCUMENTO_RE = /^[A-Z][A-Z0-9_]{0,39}$/;

export function rotuloTipoDocumento(codigo: string): string {
  return (TIPOS_DOCUMENTO as Record<string, string>)[codigo] ?? codigo;
}

/** Formatos aceitos pela API (validados também pela assinatura do arquivo). */
export const FORMATOS_ACEITOS = { "application/pdf": "PDF", "image/jpeg": "JPG", "image/png": "PNG" } as const;
export type FormatoAceito = keyof typeof FORMATOS_ACEITOS;

/** Limite da API (DocumentoService): 10 MB. */
export const LIMITE_API_BYTES = 10 * 1024 * 1024;

/**
 * Limite do envio por este frontend. O arquivo passa pelo servidor Next.js
 * (Server Action), e uma Vercel Function aceita no máximo 4,5 MB no corpo da
 * requisição inteira. 4 MB de arquivo deixam folga para o envelope multipart
 * e os campos de texto; `serverActions.bodySizeLimit` recusa o excedente.
 */
export const LIMITE_ENVIO_BYTES = 4 * 1024 * 1024;

export function formatBytes(n: number | null): string {
  if (n === null) return "tamanho não informado";
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} KB`;
  return `${(kb / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}
