"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

import { ActionNotice } from "@/components/feedback/action-notice";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { useHydrated } from "@/components/forms/use-hydrated";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions/result";

import { excluirItemAction } from "../actions";
import { useLimparAviso } from "./use-limpar-aviso";

/**
 * Exclusão de um item, sempre com confirmação. O último item de uma
 * cotação selecionada não pode ser excluído (a API responde 409): o botão
 * fica desabilitado com a explicação, e o 409 também é tratado.
 */
export function ExcluirItem({
  manutencaoId,
  cotacaoId,
  itemId,
  descricao,
  bloqueado,
  local = "tabela",
  excluir = excluirItemAction,
}: {
  manutencaoId: string;
  cotacaoId: string;
  itemId: string;
  descricao: string;
  bloqueado: boolean;
  /** Distingue os ids quando o item aparece em cartão (celular) e em tabela. */
  local?: "cartao" | "tabela";
  excluir?: (m: string, c: string, i: string) => Promise<ActionResult>;
}) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const hydrated = useHydrated();
  const limparAviso = useLimparAviso();
  const dica = `excluir-dica-${local}-${itemId}`;

  return (
    <div className="grid justify-items-start gap-1">
      {bloqueado ? (
        <>
          <Button type="button" variant="ghost" size="sm" disabled aria-describedby={dica} aria-label={`Excluir o item ${descricao}`}>
            <Trash2 aria-hidden="true" />
            Excluir
          </Button>
          <p id={dica} className="max-w-56 text-xs text-muted-foreground">
            Último item de uma cotação selecionada. Desmarque a cotação para excluí-lo.
          </p>
        </>
      ) : (
        <ConfirmDialog
          trigger={
            <Button type="button" variant="ghost" size="sm" disabled={!hydrated} aria-label={`Excluir o item ${descricao}`}>
              <Trash2 aria-hidden="true" />
              Excluir
            </Button>
          }
          title="Excluir este item?"
          description={
            <>
              <span className="font-medium">{descricao}</span> será removido da cotação e o total será recalculado pela API. Esta ação não pode ser
              desfeita.
            </>
          }
          confirmLabel="Excluir item"
          onConfirm={async () => {
            setResult(null);
            // Sucesso: a Server Action volta ao detalhe com aviso novo. Aqui só chegam recusas.
            const r = await excluir(manutencaoId, cotacaoId, itemId);
            setResult(r);
            limparAviso();
          }}
        />
      )}
      <div aria-live="polite">
        <ActionNotice result={result && !result.ok ? result : null} returnTo={`/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}`} />
      </div>
    </div>
  );
}
