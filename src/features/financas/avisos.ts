/**
 * Avisos exibidos após redirecionamentos de Server Actions. A URL carrega
 * apenas um código fixo, nunca nomes, valores ou identificadores.
 */
export const AVISOS = {
  "categoria-desativada": "Categoria desativada. Ela deixa de aparecer em novos lançamentos; os lançamentos existentes foram mantidos.",
  criado: "Lançamento criado.",
  editado: "Alterações salvas.",
  pago: "Pagamento registrado. O lançamento foi marcado como efetivado.",
} as const;

export type CodigoAviso = keyof typeof AVISOS;

export function aviso(raw: string | string[] | undefined): string | null {
  return typeof raw === "string" && raw in AVISOS ? AVISOS[raw as CodigoAviso] : null;
}
