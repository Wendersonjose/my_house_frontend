"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Archive, Loader2, Pencil } from "lucide-react";
import type { z } from "zod";

import { ActionNotice } from "@/components/feedback/action-notice";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { applyServerFieldErrors } from "@/components/forms/server-errors";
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

import { desativarCategoriaAction, renomearCategoriaAction } from "../../actions";
import { categoriaRenomearSchema } from "../../schemas";
import type { Categoria } from "../../types";

type Rename = z.input<typeof categoriaRenomearSchema>;

export type CategoriaAcoesProps = {
  categoria: Categoria;
  renomear?: (id: string, v: Rename) => Promise<ActionResult>;
  desativar?: (id: string) => Promise<ActionResult>;
};

/** Renomear (diálogo) e desativar (confirmação). A desativação é lógica, não exclusão. */
export function CategoriaAcoes({
  categoria,
  renomear = renomearCategoriaAction,
  desativar = desativarCategoriaAction,
}: CategoriaAcoesProps) {
  const [feedback, setFeedback] = useState<ActionResult | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const [renameResult, setRenameResult] = useState<ActionResult | null>(null);
  const form = useForm<Rename>({ resolver: zodResolver(categoriaRenomearSchema), defaultValues: { nome: categoria.nome } });
  const campo = `renomear-${categoria.id}`;
  const erro = form.formState.errors.nome?.message;

  const onRename = form.handleSubmit((values) =>
    startTransition(async () => {
      const r = await lock(() => renomear(categoria.id, values));
      if (!r) return;
      if (r.ok) {
        setOpen(false);
        setRenameResult(null);
        setFeedback(r);
      } else {
        setRenameResult(r);
        applyServerFieldErrors(form.setError, r.fieldErrors, ["nome"]);
      }
    }),
  );

  return (
    <div className="grid justify-items-end gap-2">
      <div className="flex flex-wrap justify-end gap-1">
        <Dialog
          open={open}
          onOpenChange={(next) => {
            if (pending) return;
            setOpen(next);
            if (next) {
              form.reset({ nome: categoria.nome });
              setRenameResult(null);
            }
          }}
        >
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" aria-label={`Renomear ${categoria.nome}`}>
              <Pencil aria-hidden="true" />
              Renomear
            </Button>
          </DialogTrigger>
          <DialogContent>
            <form method="post" onSubmit={onRename} noValidate className="grid gap-4">
              <DialogHeader>
                <DialogTitle>Renomear categoria</DialogTitle>
                <DialogDescription>O tipo da categoria não pode ser alterado.</DialogDescription>
              </DialogHeader>
              <FormField id={campo} label="Novo nome" error={erro} required>
                <Input {...form.register("nome")} {...fieldA11y(campo, { error: erro })} maxLength={100} className="h-10" />
              </FormField>
              <ActionNotice result={renameResult} returnTo="/financas/categorias" />
              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="outline" disabled={pending}>
                    Cancelar
                  </Button>
                </DialogClose>
                <Button type="submit" disabled={pending || !hydrated}>
                  {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                  Salvar nome
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          trigger={
            <Button variant="ghost" size="sm" aria-label={`Desativar ${categoria.nome}`}>
              <Archive aria-hidden="true" />
              Desativar
            </Button>
          }
          title={`Desativar "${categoria.nome}"?`}
          description="A categoria deixa de ser listada e não poderá ser usada em novos lançamentos. Os lançamentos existentes não são apagados. A API não oferece reativação."
          confirmLabel="Desativar categoria"
          onConfirm={async () => setFeedback(await desativar(categoria.id))}
        />
      </div>
      <div aria-live="polite" className="w-full">
        <ActionNotice result={feedback} returnTo="/financas/categorias" />
      </div>
    </div>
  );
}
