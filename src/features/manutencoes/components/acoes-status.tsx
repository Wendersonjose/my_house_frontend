"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Loader2 } from "lucide-react";

import { ActionNotice } from "@/components/feedback/action-notice";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { ActionResult } from "@/lib/actions/result";

import { alterarStatusManutencaoAction } from "../actions";
import { ACOES_COM_CONFIRMACAO, ROTULO_ACAO, acoesPermitidas, type AcaoManutencao } from "../regras";
import type { StatusManutencao } from "../types";

const CONFIRMACAO: Record<"concluir" | "cancelar", { titulo: string; texto: string; botao: string }> = {
  concluir: {
    titulo: "Concluir esta manutenção?",
    texto: "A data de conclusão será registrada pela API como hoje. Depois de concluída, a manutenção não pode mais ser editada nem mudar de situação.",
    botao: "Concluir manutenção",
  },
  cancelar: {
    titulo: "Cancelar esta manutenção?",
    texto: "O cancelamento é definitivo: a manutenção não poderá ser editada nem reaberta.",
    botao: "Cancelar manutenção",
  },
};

/**
 * Ações de status permitidas para a situação atual. A tela só muda depois
 * da resposta da API (a Server Action recarrega os dados); nada é alterado
 * localmente por antecipação. `compacto` usa um menu (tabela e Kanban).
 */
export function AcoesStatus({
  id,
  titulo,
  status,
  compacto = false,
  alterar = alterarStatusManutencaoAction,
}: {
  id: string;
  titulo: string;
  status: StatusManutencao;
  compacto?: boolean;
  alterar?: (id: string, acao: AcaoManutencao, destino?: "detalhe") => Promise<ActionResult>;
}) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [confirmando, setConfirmando] = useState<"concluir" | "cancelar" | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const acoes = acoesPermitidas(status);
  if (acoes.length === 0) return null;

  const executar = (acao: AcaoManutencao) =>
    startTransition(async () => {
      // Fora do modo compacto (detalhe), o sucesso recarrega o detalhe com aviso novo.
      const r = await lock(() => (compacto ? alterar(id, acao) : alterar(id, acao, "detalhe")));
      if (r) setResult(r);
      setConfirmando(null);
    });
  const escolher = (acao: AcaoManutencao) => {
    setResult(null);
    if (ACOES_COM_CONFIRMACAO.has(acao)) setConfirmando(acao as "concluir" | "cancelar");
    else executar(acao);
  };
  const desabilitado = pending || !hydrated;

  return (
    <div className="grid gap-2">
      {compacto ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" disabled={desabilitado} aria-label={`Mudar situação de ${titulo}`}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Situação
              <ChevronDown aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {acoes.map((a) => (
              <DropdownMenuItem key={a} onSelect={() => escolher(a)} variant={a === "cancelar" ? "destructive" : "default"}>
                {ROTULO_ACAO[a]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Mudar situação">
          {acoes.map((a) => (
            <Button
              key={a}
              size="sm"
              variant={a === "cancelar" ? "destructive" : a === "concluir" ? "default" : "outline"}
              disabled={desabilitado}
              onClick={() => escolher(a)}
            >
              {ROTULO_ACAO[a]}
            </Button>
          ))}
        </div>
      )}

      <AlertDialog open={confirmando !== null} onOpenChange={(open) => (!open && !pending ? setConfirmando(null) : undefined)}>
        {confirmando ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{CONFIRMACAO[confirmando].titulo}</AlertDialogTitle>
              <AlertDialogDescription>
                <span className="font-medium">{titulo}</span>. {CONFIRMACAO[confirmando].texto}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Voltar</AlertDialogCancel>
              <Button type="button" variant={confirmando === "cancelar" ? "destructive" : "default"} disabled={pending} onClick={() => executar(confirmando)}>
                {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {CONFIRMACAO[confirmando].botao}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>

      <div aria-live="polite">
        <ActionNotice result={result} returnTo={`/manutencoes/${id}`} />
      </div>
    </div>
  );
}
