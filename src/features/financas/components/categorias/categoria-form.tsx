"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Loader2, Plus } from "lucide-react";
import type { z } from "zod";

import { ActionNotice } from "@/components/feedback/action-notice";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { applyServerFieldErrors } from "@/components/forms/server-errors";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { ActionResult } from "@/lib/actions/result";

import { criarCategoriaAction } from "../../actions";
import { categoriaCriarSchema } from "../../schemas";
import { ROTULO_TIPO_CATEGORIA, TIPOS_CATEGORIA } from "../../types";

type Input = z.input<typeof categoriaCriarSchema>;

export function CategoriaForm({ action = criarCategoriaAction }: { action?: (v: Input) => Promise<ActionResult> }) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const form = useForm<Input>({
    resolver: zodResolver(categoriaCriarSchema),
    defaultValues: { nome: "", tipo: "DESPESA" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const r = await lock(() => action(values));
      if (!r) return;
      setResult(r);
      if (r.ok) form.reset({ nome: "", tipo: values.tipo });
      else applyServerFieldErrors(form.setError, r.fieldErrors, ["nome", "tipo"]);
    }),
  );

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4" aria-label="Nova categoria">
      <FormField id="categoria-nome" label="Nome" error={errors.nome?.message} required>
        <Input
          {...form.register("nome")}
          {...fieldA11y("categoria-nome", { error: errors.nome?.message })}
          maxLength={100}
          autoComplete="off"
          className="h-10"
        />
      </FormField>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Tipo</legend>
        <Controller
          control={form.control}
          name="tipo"
          render={({ field }) => (
            <RadioGroup value={field.value} onValueChange={field.onChange} className="flex flex-wrap gap-2">
              {TIPOS_CATEGORIA.map((t) => (
                <Label
                  key={t}
                  htmlFor={`categoria-tipo-${t}`}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
                >
                  <RadioGroupItem id={`categoria-tipo-${t}`} value={t} />
                  {ROTULO_TIPO_CATEGORIA[t]}
                </Label>
              ))}
            </RadioGroup>
          )}
        />
        {errors.tipo ? <p className="text-sm text-destructive">{errors.tipo.message}</p> : null}
      </fieldset>

      <div aria-live="polite">
        <ActionNotice result={result} returnTo="/financas/categorias" />
      </div>

      <Button type="submit" disabled={pending || !hydrated} className="h-10 w-full sm:w-auto sm:justify-self-start">
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
        Criar categoria
      </Button>
    </form>
  );
}
