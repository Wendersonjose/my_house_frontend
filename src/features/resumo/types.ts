import type { Competencia } from "@/lib/dates";
import type { Cents } from "@/lib/money";

/**
 * Espelho de DadosResumoCompetencia (Spring):
 * familiaId (UUID), mesReferencia (LocalDate, 1º dia da competência) e quatro
 * BigDecimal. Os valores ficam em centavos; `null` significa "não informado"
 * pela API e nunca é exibido como zero.
 */
export type ResumoCompetencia = {
  familiaId: string;
  mesReferencia: string; // "AAAA-MM-DD" (data civil)
  competencia: Competencia; // "AAAA-MM"
  receitasEfetivadas: Cents | null;
  despesasEfetivadas: Cents | null;
  receitasPrevistas: Cents | null;
  despesasPrevistas: Cents | null;
};
