"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import type { z } from "zod";

import { ActionNotice } from "@/components/feedback/action-notice";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { applyServerFieldErrors } from "@/components/forms/server-errors";
import { selectClass } from "@/components/forms/styles";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actions/result";

import { atualizarDocumentoAction, excluirDocumentoAction } from "../actions";
import { documentoMetadadosSchema } from "../schemas";
import { TIPOS_DOCUMENTO, type Documento } from "../types";

type Valores = z.input<typeof documentoMetadadosSchema>;

export type DocumentoAcoesProps = {
  documento: Pick<Documento, "id" | "descricao" | "tipoDocumento" | "nomeOriginal">;
  atualizar?: (id: string, v: Valores) => Promise<ActionResult>;
  excluir?: (id: string) => Promise<ActionResult>;
};

/** Edição de tipo e descrição (o arquivo não muda) e exclusão lógica com confirmação. */
export function DocumentoAcoes({ documento: d, atualizar = atualizarDocumentoAction, excluir = excluirDocumentoAction }: DocumentoAcoesProps) {
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState<ActionResult | null>(null);
  const [erro, setErro] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const valores = { tipoDocumento: d.tipoDocumento, descricao: d.descricao };
  const form = useForm<Valores>({ resolver: zodResolver(documentoMetadadosSchema), defaultValues: valores });
  const { errors } = form.formState;
  const tipoConhecido = d.tipoDocumento in TIPOS_DOCUMENTO;

  const onSubmit = form.handleSubmit((v) =>
    startTransition(async () => {
      const r = await lock(() => atualizar(d.id, v));
      if (!r) return;
      if (r.ok) {
        setOpen(false);
        setFeedback(r);
      } else {
        setErro(r);
        applyServerFieldErrors(form.setError, r.fieldErrors, ["tipoDocumento", "descricao"]);
      }
    }),
  );

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <Dialog
          open={open}
          onOpenChange={(next) => {
            if (pending) return;
            setOpen(next);
            if (next) {
              form.reset(valores);
              setErro(null);
            }
          }}
        >
          <DialogTrigger asChild>
            <Button variant="outline" size="sm">
              <Pencil aria-hidden="true" />
              Editar informações
            </Button>
          </DialogTrigger>
          <DialogContent>
            <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
              <DialogHeader>
                <DialogTitle>Editar informações do documento</DialogTitle>
                <DialogDescription>O arquivo e o vínculo não podem ser alterados pela API.</DialogDescription>
              </DialogHeader>
              <FormField id="doc-edit-tipo" label="Tipo" error={errors.tipoDocumento?.message} required>
                <select {...form.register("tipoDocumento")} {...fieldA11y("doc-edit-tipo", { error: errors.tipoDocumento?.message })} className={selectClass}>
                  {!tipoConhecido ? <option value={d.tipoDocumento}>{d.tipoDocumento}</option> : null}
                  {Object.entries(TIPOS_DOCUMENTO).map(([codigo, rotulo]) => (
                    <option key={codigo} value={codigo}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="doc-edit-descricao" label="Descrição" error={errors.descricao?.message} required>
                <Input {...form.register("descricao")} {...fieldA11y("doc-edit-descricao", { error: errors.descricao?.message })} maxLength={255} className="h-10" />
              </FormField>
              <ActionNotice result={erro} returnTo={`/documentos/${d.id}`} />
              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="outline" disabled={pending}>
                    Cancelar
                  </Button>
                </DialogClose>
                <Button type="submit" disabled={pending || !hydrated}>
                  {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                  Salvar
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          trigger={
            <Button variant="outline" size="sm">
              <Trash2 aria-hidden="true" />
              Excluir
            </Button>
          }
          title="Excluir este documento?"
          description={`"${d.nomeOriginal}" deixa de aparecer para a família. A exclusão é lógica: a API mantém o registro e não oferece restauração.`}
          confirmLabel="Excluir documento"
          onConfirm={async () => setFeedback(await excluir(d.id))}
        />
      </div>
      <div aria-live="polite">
        <ActionNotice result={feedback} returnTo={`/documentos/${d.id}`} />
      </div>
    </div>
  );
}
