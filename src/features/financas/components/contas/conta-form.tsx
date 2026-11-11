"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2, Plus } from "lucide-react";
import type { z } from "zod";

import { ActionNotice } from "@/components/feedback/action-notice";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { applyServerFieldErrors } from "@/components/forms/server-errors";
import { selectClass } from "@/components/forms/styles";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actions/result";

import { criarContaAction } from "../../actions";
import { contaCriarSchema } from "../../schemas";
import { ROTULO_TIPO_CONTA, TIPOS_CONTA } from "../../types";

type Input = z.input<typeof contaCriarSchema>;
const VAZIO: Input = { nome: "", tipo: "CORRENTE", saldoInicial: "", dataSaldoInicial: "" };

export function ContaForm({ action = criarContaAction }: { action?: (v: Input) => Promise<ActionResult> }) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const form = useForm<Input, unknown, z.output<typeof contaCriarSchema>>({
    resolver: zodResolver(contaCriarSchema),
    defaultValues: VAZIO,
  });
  const { errors } = form.formState;
  const saldoDica = "Valor na data informada, como 1.234,56. Use sinal de menos para saldo negativo.";
  const dataDica = "Se ficar em branco, usamos a data de hoje (horário de Brasília). Saldo em branco vira R$ 0,00.";

  const onSubmit = form.handleSubmit(() =>
    startTransition(async () => {
      // Envia os valores digitados; o servidor valida de novo com o mesmo schema.
      const r = await lock(() => action(form.getValues()));
      if (!r) return;
      setResult(r);
      if (r.ok) form.reset(VAZIO);
      else applyServerFieldErrors(form.setError, r.fieldErrors, ["nome", "tipo", "saldoInicial", "dataSaldoInicial"]);
    }),
  );

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4" aria-label="Nova conta">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="conta-nome" label="Nome" error={errors.nome?.message} required>
          <Input
            {...form.register("nome")}
            {...fieldA11y("conta-nome", { error: errors.nome?.message })}
            maxLength={100}
            autoComplete="off"
            className="h-10"
          />
        </FormField>
        <FormField id="conta-tipo" label="Tipo" error={errors.tipo?.message} required>
          <select {...form.register("tipo")} {...fieldA11y("conta-tipo", { error: errors.tipo?.message })} className={selectClass}>
            {TIPOS_CONTA.map((t) => (
              <option key={t} value={t}>
                {ROTULO_TIPO_CONTA[t]}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="conta-saldo" label="Saldo inicial (R$)" hint={saldoDica} error={errors.saldoInicial?.message}>
          <Input
            {...form.register("saldoInicial")}
            {...fieldA11y("conta-saldo", { hint: saldoDica, error: errors.saldoInicial?.message })}
            inputMode="decimal"
            placeholder="0,00"
            autoComplete="off"
            className="tabular h-10"
          />
        </FormField>
        <FormField id="conta-data" label="Data do saldo inicial" hint={dataDica} error={errors.dataSaldoInicial?.message}>
          <Input
            {...form.register("dataSaldoInicial")}
            {...fieldA11y("conta-data", { hint: dataDica, error: errors.dataSaldoInicial?.message })}
            type="date"
            className="h-10"
          />
        </FormField>
      </div>

      <div aria-live="polite">
        <ActionNotice result={result} returnTo="/financas/contas" />
      </div>

      <Button type="submit" disabled={pending || !hydrated} className="h-10 w-full sm:w-auto sm:justify-self-start">
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
        Criar conta
      </Button>
    </form>
  );
}
