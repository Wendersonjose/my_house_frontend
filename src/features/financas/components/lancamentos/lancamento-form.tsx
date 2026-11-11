"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Loader2, Save } from "lucide-react";
import type { z } from "zod";

import { ActionNotice } from "@/components/feedback/action-notice";
import { Notice } from "@/components/feedback/notice";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { applyServerFieldErrors } from "@/components/forms/server-errors";
import { selectClass } from "@/components/forms/styles";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/actions/result";

import { salvarLancamentoAction } from "../../actions";
import { statusPermitidos } from "../../lancamentos";
import { lancamentoSchema, type LancamentoFormValues } from "../../schemas";
import {
  ROTULO_STATUS_LANCAMENTO,
  ROTULO_TIPO_CATEGORIA,
  ROTULO_TIPO_CONTA,
  TIPOS_CATEGORIA,
  type Categoria,
  type Conta,
  type ImovelResumo,
  type StatusLancamento,
} from "../../types";

type Output = z.output<typeof lancamentoSchema>;

const CAMPOS = [
  "tipo",
  "descricao",
  "valor",
  "contaId",
  "categoriaId",
  "competencia",
  "vencimento",
  "status",
  "efetivadoEm",
  "imovelId",
  "observacao",
] as const;

export type LancamentoFormProps = {
  /** null = novo lançamento. */
  id: string | null;
  inicial: LancamentoFormValues;
  statusOriginal: StatusLancamento | null;
  contas: Conta[];
  categorias: Categoria[];
  /** null = não foi possível consultar imóveis autorizados. */
  imoveis: ImovelResumo[] | null;
  /** Por que os imóveis não estão disponíveis como opção. */
  motivoImoveis?: string | null;
  avisos?: string[];
  salvar?: (id: string | null, v: LancamentoFormValues) => Promise<ActionResult>;
};

export function LancamentoForm({
  id,
  inicial,
  statusOriginal,
  contas,
  categorias,
  imoveis,
  motivoImoveis,
  avisos = [],
  salvar = salvarLancamentoAction,
}: LancamentoFormProps) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const form = useForm<LancamentoFormValues, unknown, Output>({
    resolver: zodResolver(lancamentoSchema),
    defaultValues: inicial,
  });
  const { errors } = form.formState;
  const tipo = useWatch({ control: form.control, name: "tipo" });
  const status = useWatch({ control: form.control, name: "status" });
  const categoriasDoTipo = categorias.filter((c) => c.tipo === tipo);
  const retorno = id ? `/financas/lancamentos/${id}/editar` : "/financas/lancamentos/novo";

  const onSubmit = form.handleSubmit(() =>
    startTransition(async () => {
      // Envia os valores digitados; o servidor valida de novo com o mesmo schema.
      const r = await lock(() => salvar(id, form.getValues()));
      if (r) {
        setResult(r);
        if (!r.ok) applyServerFieldErrors(form.setError, r.fieldErrors, CAMPOS);
      }
    }),
  );

  const e = (campo: (typeof CAMPOS)[number]) => errors[campo]?.message;

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-5" aria-label={id ? "Editar lançamento" : "Novo lançamento"}>
      {avisos.map((a) => (
        <Notice key={a} tone="info">
          {a}
        </Notice>
      ))}

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Tipo</legend>
        <Controller
          control={form.control}
          name="tipo"
          render={({ field }) => (
            <RadioGroup
              value={field.value}
              onValueChange={(v) => {
                field.onChange(v);
                // A categoria precisa ser do mesmo tipo do lançamento.
                const atual = form.getValues("categoriaId");
                if (atual && !categorias.some((c) => c.id === atual && c.tipo === v)) form.setValue("categoriaId", "");
              }}
              className="flex flex-wrap gap-2"
            >
              {TIPOS_CATEGORIA.map((t) => (
                <Label
                  key={t}
                  htmlFor={`lanc-tipo-${t}`}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
                >
                  <RadioGroupItem id={`lanc-tipo-${t}`} value={t} />
                  {ROTULO_TIPO_CATEGORIA[t]}
                </Label>
              ))}
            </RadioGroup>
          )}
        />
        {e("tipo") ? <p className="text-sm text-destructive">{e("tipo")}</p> : null}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField id="lanc-descricao" label="Descrição" error={e("descricao")} required>
            <Input
              {...form.register("descricao")} defaultValue={inicial.descricao}
              {...fieldA11y("lanc-descricao", { error: e("descricao") })}
              maxLength={240}
              autoComplete="off"
              className="h-10"
            />
          </FormField>
        </div>

        <FormField id="lanc-valor" label="Valor (R$)" hint="Ex.: 1.234,56" error={e("valor")} required>
          <Input
            {...form.register("valor")} defaultValue={inicial.valor}
            {...fieldA11y("lanc-valor", { hint: "Ex.: 1.234,56", error: e("valor") })}
            inputMode="decimal"
            placeholder="0,00"
            autoComplete="off"
            className="tabular h-10"
          />
        </FormField>

        <FormField id="lanc-conta" label="Conta" error={e("contaId")} required>
          <select {...form.register("contaId")} defaultValue={inicial.contaId} {...fieldA11y("lanc-conta", { error: e("contaId") })} className={selectClass}>
            <option value="">Escolha a conta</option>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome} · {ROTULO_TIPO_CONTA[c.tipo]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id="lanc-categoria"
          label="Categoria"
          hint={categoriasDoTipo.length === 0 ? `Não há categorias ativas de ${ROTULO_TIPO_CATEGORIA[tipo].toLowerCase()}.` : undefined}
          error={e("categoriaId")}
          required
        >
          <select
            {...form.register("categoriaId")} defaultValue={inicial.categoriaId}
            {...fieldA11y("lanc-categoria", {
              hint: categoriasDoTipo.length === 0 ? "sem categorias" : undefined,
              error: e("categoriaId"),
            })}
            className={selectClass}
          >
            <option value="">Escolha a categoria</option>
            {categoriasDoTipo.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id="lanc-competencia" label="Competência" hint="Mês ao qual o lançamento pertence (AAAA-MM)." error={e("competencia")} required>
          <Input
            {...form.register("competencia")} defaultValue={inicial.competencia}
            {...fieldA11y("lanc-competencia", { hint: "Mês ao qual o lançamento pertence (AAAA-MM).", error: e("competencia") })}
            type="month"
            className="h-10"
          />
        </FormField>

        <FormField id="lanc-vencimento" label="Vencimento" error={e("vencimento")} required>
          <Input {...form.register("vencimento")} defaultValue={inicial.vencimento} {...fieldA11y("lanc-vencimento", { error: e("vencimento") })} type="date" className="h-10" />
        </FormField>

        <FormField
          id="lanc-status"
          label="Situação"
          hint={statusOriginal === "CANCELADO" ? "Lançamento cancelado não pode mudar de situação." : undefined}
          error={e("status")}
          required
        >
          <select
            {...form.register("status", {
              onChange: (ev: React.ChangeEvent<HTMLSelectElement>) => {
                if (ev.target.value !== "EFETIVADO") form.setValue("efetivadoEm", "");
              },
            })} defaultValue={inicial.status}
            {...fieldA11y("lanc-status", {
              hint: statusOriginal === "CANCELADO" ? "cancelado" : undefined,
              error: e("status"),
            })}
            className={selectClass}
          >
            {statusPermitidos(statusOriginal).map((s) => (
              <option key={s} value={s}>
                {ROTULO_STATUS_LANCAMENTO[s]}
              </option>
            ))}
          </select>
        </FormField>

        {status === "EFETIVADO" ? (
          <FormField
            id="lanc-efetivado"
            label={tipo === "RECEITA" ? "Data do recebimento" : "Data do pagamento"}
            hint="Registro informado por você; não é confirmação bancária."
            error={e("efetivadoEm")}
            required
          >
            <Input
              {...form.register("efetivadoEm")} defaultValue={inicial.efetivadoEm}
              {...fieldA11y("lanc-efetivado", { hint: "Registro informado por você.", error: e("efetivadoEm") })}
              type="date"
              className="h-10"
            />
          </FormField>
        ) : null}

        <FormField
          id="lanc-imovel"
          label="Imóvel (opcional)"
          hint={imoveis === null ? (motivoImoveis ?? "Não foi possível consultar os imóveis autorizados.") : "Precisa estar vinculado a esta família."}
          error={e("imovelId")}
        >
          {imoveis === null ? (
            <>
              {/* Sem opções confiáveis: o vínculo atual é mantido como está. */}
              <input type="hidden" {...form.register("imovelId")} defaultValue={inicial.imovelId} />
              <select id="lanc-imovel" disabled aria-describedby="lanc-imovel-dica" className={selectClass} value={inicial.imovelId} onChange={() => undefined}>
                <option value="">Nenhum imóvel</option>
                {inicial.imovelId ? <option value={inicial.imovelId}>Imóvel atual (mantido)</option> : null}
              </select>
            </>
          ) : (
            <select
              {...form.register("imovelId")}
              defaultValue={inicial.imovelId}
              {...fieldA11y("lanc-imovel", { hint: "imóvel", error: e("imovelId") })}
              className={selectClass}
            >
              <option value="">Nenhum imóvel</option>
              {imoveis.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.descricao}
                </option>
              ))}
            </select>
          )}
        </FormField>

        <div className="sm:col-span-2">
          <FormField id="lanc-observacao" label="Observações" error={e("observacao")}>
            <Textarea {...form.register("observacao")} defaultValue={inicial.observacao} {...fieldA11y("lanc-observacao", { error: e("observacao") })} rows={3} />
          </FormField>
        </div>
      </div>

      <div aria-live="polite">
        <ActionNotice result={result} returnTo={retorno} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !hydrated} className="h-10">
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
          {id ? "Salvar alterações" : "Criar lançamento"}
        </Button>
        <Button asChild variant="outline" className="h-10">
          <Link href={id ? `/financas/lancamentos/${id}` : "/financas/lancamentos"}>Cancelar</Link>
        </Button>
      </div>
    </form>
  );
}
