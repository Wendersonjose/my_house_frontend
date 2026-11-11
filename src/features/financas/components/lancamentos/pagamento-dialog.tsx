"use client";

import { useState, useTransition } from "react";
import { CircleCheck, Loader2 } from "lucide-react";

import { ActionNotice } from "@/components/feedback/action-notice";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actions/result";
import { isCivilDate } from "@/lib/dates";

import { pagarLancamentoAction } from "../../actions";

export type PagamentoDialogProps = {
  id: string;
  descricao: string;
  /** Valor e vencimento já formatados (R$ e DD/MM/AAAA). */
  valor: string;
  vencimento: string | null;
  /** Hoje em Brasília (AAAA-MM-DD): data sugerida e limite máximo. */
  hoje: string;
  variant?: "default" | "outline";
  /** Após o sucesso: detalhe do lançamento (padrão) ou a tela de Pagamentos. */
  destino?: "detalhe" | "pagamentos";
  pagar?: (id: string, v: { dataPagamento: string }, destino?: "detalhe" | "pagamentos") => Promise<ActionResult>;
};

/**
 * Confirmação do pagamento de um lançamento previsto. Registrar o pagamento
 * apenas marca o lançamento como efetivado na data informada; não é uma
 * transferência bancária. Em caso de sucesso a Server Action redireciona
 * para o detalhe; em caso de recusa o erro aparece aqui e nada muda na tela.
 */
export function PagamentoDialog({
  id,
  descricao,
  valor,
  vencimento,
  hoje,
  variant = "default",
  destino = "detalhe",
  pagar = pagarLancamentoAction,
}: PagamentoDialogProps) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(hoje);
  const [erro, setErro] = useState<string | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const campo = `pagamento-data-${id}`;

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isCivilDate(data)) return setErro("Informe a data do pagamento.");
    if (data > hoje) return setErro("A data do pagamento não pode ser futura.");
    setErro(null);
    startTransition(async () => {
      const r = await lock(() => pagar(id, { dataPagamento: data }, destino));
      if (!r) return;
      setResult(r);
      if (!r.ok && r.fieldErrors.dataPagamento) setErro(r.fieldErrors.dataPagamento);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (next) {
          setData(hoje);
          setErro(null);
          setResult(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant={variant} size="sm" aria-label={`Registrar pagamento de ${descricao}`}>
          <CircleCheck aria-hidden="true" />
          Registrar pagamento
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Registrar pagamento</DialogTitle>
            <DialogDescription>
              Marca o lançamento como efetivado na data informada. Não movimenta dinheiro nem faz transferência bancária.
              Depois de efetivado, o lançamento não pode mais ser editado.
            </DialogDescription>
          </DialogHeader>
          <dl className="grid gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
            <div className="grid gap-0.5">
              <dt className="text-xs text-muted-foreground">Descrição</dt>
              <dd className="font-medium wrap-anywhere">{descricao}</dd>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-0.5">
                <dt className="text-xs text-muted-foreground">Valor</dt>
                <dd className="tabular font-semibold">{valor}</dd>
              </div>
              <div className="grid gap-0.5">
                <dt className="text-xs text-muted-foreground">Vencimento</dt>
                <dd className="tabular">{vencimento ?? "Não informado"}</dd>
              </div>
            </div>
          </dl>
          <FormField id={campo} label="Data do pagamento" error={erro} required>
            <Input
              type="date"
              name="dataPagamento"
              value={data}
              max={hoje}
              onChange={(e) => setData(e.target.value)}
              {...fieldA11y(campo, { error: erro })}
              className="h-10"
            />
          </FormField>
          <ActionNotice result={result && !result.ok ? result : null} returnTo={`/financas/lancamentos/${id}`} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={pending}>
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending || !hydrated}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Confirmar pagamento
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
