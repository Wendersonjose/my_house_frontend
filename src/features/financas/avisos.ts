/**
 * Avisos exibidos após redirecionamentos de Server Actions. A URL carrega
 * apenas um código fixo, nunca nomes, valores ou identificadores.
 */
export const AVISOS = {
  "categoria-desativada": "Categoria desativada. Ela deixa de aparecer em novos lançamentos; os lançamentos existentes foram mantidos.",
  criado: "Lançamento criado.",
  editado: "Alterações salvas.",
  pago: "Pagamento registrado. O lançamento foi marcado como efetivado.",
  "imovel-criado": "Imóvel cadastrado.",
  "imovel-editado": "Alterações do imóvel salvas.",
  "documento-enviado": "Documento enviado.",
  "documento-editado": "Informações do documento salvas.",
  "manutencao-criada": "Manutenção cadastrada como planejada.",
  "manutencao-editada": "Alterações da manutenção salvas.",
  "situacao-alterada": "Situação da manutenção atualizada.",
  "cotacao-criada": "Cotação cadastrada. Agora adicione os itens da proposta; o total é calculado pela API.",
  "cotacao-editada": "Informações da cotação salvas.",
  "item-excluido": "Item excluído. O total da cotação foi recalculado pela API.",
  "documento-excluido": "Documento excluído. Ele deixa de aparecer na lista; a API mantém o registro (exclusão lógica).",
} as const;

export type CodigoAviso = keyof typeof AVISOS;

export function aviso(raw: string | string[] | undefined): string | null {
  return typeof raw === "string" && raw in AVISOS ? AVISOS[raw as CodigoAviso] : null;
}
