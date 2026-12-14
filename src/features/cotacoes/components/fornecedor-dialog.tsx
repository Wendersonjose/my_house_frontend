"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2, Save } from "lucide-react";

import { ActionNotice } from "@/components/feedback/action-notice";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { applyServerFieldErrors } from "@/components/forms/server-errors";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActionFailure, ActionResult } from "@/lib/actions/result";

import { cadastrarFornecedorAction } from "../actions";
import { CAMPOS_FORNECEDOR, FORNECEDOR_VAZIO, fornecedorSchema, type FornecedorDados, type FornecedorFormValues } from "../schemas";

export type CadastrarFornecedor = (v: FornecedorFormValues, retorno: string) => Promise<ActionResult<{ id: string; nome: string } | null>>;

/**
 * Cadastro rápido de fornecedor da família ativa (POST /fornecedores). A API
 * não tem edição nem exclusão de fornecedor. Fica fora do <form> da cotação
 * para que o envio de um formulário não dispare o outro.
 */
export function FornecedorDialog({
  open,
  onOpenChange,
  retorno,
  onCriado,
  cadastrar = cadastrarFornecedorAction,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  retorno: string;
  onCriado: (f: { id: string; nome: string }, mensagem: string) => void;
  cadastrar?: CadastrarFornecedor;
}) {
  const [result, setResult] = useState<ActionFailure | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const form = useForm<FornecedorFormValues, unknown, FornecedorDados>({ resolver: zodResolver(fornecedorSchema), defaultValues: FORNECEDOR_VAZIO });
  const { errors } = form.formState;
  const e = (c: keyof FornecedorFormValues) => errors[c]?.message;

  const onSubmit = form.handleSubmit(() =>
    startTransition(async () => {
      setResult(null);
      const r = await lock(() => cadastrar(form.getValues(), retorno));
      if (!r) return;
      if (r.ok && r.data) {
        form.reset(FORNECEDOR_VAZIO);
        onCriado(r.data, r.message);
        onOpenChange(false);
        return;
      }
      if (!r.ok) {
        setResult(r);
        applyServerFieldErrors(form.setError, r.fieldErrors, CAMPOS_FORNECEDOR);
      }
    }),
  );

  return (
    <Dialog open={open} onOpenChange={(next) => (!pending ? onOpenChange(next) : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo fornecedor</DialogTitle>
          <DialogDescription>O fornecedor fica disponível para todas as cotações da família. Depois de cadastrado, não pode ser editado nem excluído por aqui.</DialogDescription>
        </DialogHeader>
        <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4" aria-label="Cadastrar fornecedor">
          <FormField id="f-nome" label="Nome" required error={e("nome")}>
            <Input {...form.register("nome")} maxLength={150} autoComplete="organization" {...fieldA11y("f-nome", { error: e("nome") })} className="h-10" />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="f-telefone" label="Telefone" error={e("telefone")}>
              <Input {...form.register("telefone")} maxLength={30} inputMode="tel" autoComplete="tel" {...fieldA11y("f-telefone", { error: e("telefone") })} className="h-10" />
            </FormField>
            <FormField id="f-email" label="E-mail" error={e("email")}>
              <Input {...form.register("email")} type="email" maxLength={150} autoComplete="email" {...fieldA11y("f-email", { error: e("email") })} className="h-10" />
            </FormField>
          </div>
          <FormField id="f-obs" label="Observações" error={e("observacao")} hint="Até 5.000 caracteres.">
            <Textarea {...form.register("observacao")} rows={2} {...fieldA11y("f-obs", { error: e("observacao"), hint: "x" })} />
          </FormField>
          <div aria-live="polite">
            <ActionNotice result={result} returnTo={retorno} />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={pending}>
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending || !hydrated}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
              Cadastrar fornecedor
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
