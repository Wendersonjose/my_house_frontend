"use client";

import { useState, useTransition } from "react";
import { Loader2, Square, SquareCheck } from "lucide-react";

import { ActionNotice } from "@/components/feedback/action-notice";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions/result";

import { alterarSelecaoAction } from "../actions";
import { useLimparAviso } from "./use-limpar-aviso";

/**
 * Seleção independente de UMA cotação (não é radio: as outras seleções
 * continuam como estão). O estado exibido só muda depois da resposta da
 * API, quando a página é recarregada pela Server Action.
 */
export function SelecaoToggle({
  manutencaoId,
  cotacaoId,
  fornecedor,
  selecionada,
  semItens = false,
  alterar = alterarSelecaoAction,
}: {
  manutencaoId: string;
  cotacaoId: string;
  fornecedor: string;
  selecionada: boolean;
  /** Conhecido só no detalhe (a listagem da API não informa os itens). */
  semItens?: boolean;
  alterar?: (m: string, c: string, selecionar: boolean) => Promise<ActionResult>;
}) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const limparAviso = useLimparAviso();
  const bloqueada = !selecionada && semItens;
  const dica = `selecao-dica-${cotacaoId}`;

  const alternar = () =>
    startTransition(async () => {
      setResult(null);
      const r = await lock(() => alterar(manutencaoId, cotacaoId, !selecionada));
      if (r) {
        setResult(r);
        limparAviso();
      }
    });

  return (
    <div className="grid justify-items-start gap-1.5">
      <Button
        type="button"
        size="sm"
        variant={selecionada ? "secondary" : "outline"}
        aria-pressed={selecionada}
        aria-label={`${selecionada ? "Desmarcar" : "Selecionar"} a cotação de ${fornecedor}`}
        aria-describedby={bloqueada ? dica : undefined}
        disabled={pending || !hydrated || bloqueada}
        onClick={alternar}
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : selecionada ? <SquareCheck aria-hidden="true" /> : <Square aria-hidden="true" />}
        {selecionada ? "Desmarcar" : "Selecionar"}
      </Button>
      {bloqueada ? (
        <p id={dica} className="text-xs text-muted-foreground">
          Adicione ao menos um item para poder selecionar.
        </p>
      ) : null}
      <div aria-live="polite" className="w-full">
        <ActionNotice result={result} returnTo={`/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}`} />
      </div>
    </div>
  );
}
