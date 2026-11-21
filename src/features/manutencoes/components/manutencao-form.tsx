"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2, RefreshCw, Save } from "lucide-react";

import { ActionNotice } from "@/components/feedback/action-notice";
import { Notice } from "@/components/feedback/notice";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { applyServerFieldErrors } from "@/components/forms/server-errors";
import { selectClass } from "@/components/forms/styles";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatCivilDate, formatInstant } from "@/lib/dates";

import { salvarManutencaoAction, type ResultadoSalvar, type VersaoServidor } from "../actions";
import { CAMPOS_MANUTENCAO, manutencaoSchema, type ManutencaoDados, type ManutencaoFormValues } from "../schemas";
import { AMBIENTES_SUGERIDOS, PRIORIDADES_MANUTENCAO, ROTULO_PRIORIDADE, ROTULO_TIPO_MANUTENCAO, TIPOS_MANUTENCAO } from "../types";

export type ManutencaoFormProps = {
  /** null = cadastro. */
  id: string | null;
  inicial: ManutencaoFormValues;
  /** Imóveis da família selecionada; null = indisponível (com `motivoImoveis`). */
  imoveis: { id: number; nome: string }[] | null;
  motivoImoveis?: string | null;
  /** Na edição, nome do imóvel (que não pode ser alterado). */
  imovelAtual?: string;
  salvar?: (id: string | null, v: ManutencaoFormValues) => Promise<ResultadoSalvar>;
};

function VersaoAtual({ v }: { v: VersaoServidor }) {
  return (
    <div className="grid gap-2 rounded-lg border border-warning/50 bg-warning-soft/40 p-3 text-sm" role="status">
      <p className="font-medium">Versão atual no servidor</p>
      <dl className="grid gap-1 sm:grid-cols-2">
        <div><dt className="inline text-muted-foreground">Situação: </dt><dd className="inline">{v.status}</dd></div>
        <div><dt className="inline text-muted-foreground">Título: </dt><dd className="inline wrap-anywhere">{v.titulo}</dd></div>
        <div><dt className="inline text-muted-foreground">Prioridade: </dt><dd className="inline">{v.prioridade}</dd></div>
        <div><dt className="inline text-muted-foreground">Estimado: </dt><dd className="inline">{v.valorEstimado ?? "—"}</dd></div>
        <div><dt className="inline text-muted-foreground">Prevista: </dt><dd className="inline">{formatCivilDate(v.dataPrevista) ?? "—"}</dd></div>
        <div><dt className="inline text-muted-foreground">Atualizada em: </dt><dd className="inline">{formatInstant(v.atualizadoEm) ?? "—"}</dd></div>
      </dl>
      <p className="text-xs text-muted-foreground">
        {v.encerrada
          ? "A manutenção foi encerrada e não pode mais ser editada."
          : "Seus dados digitados foram mantidos abaixo. Compare com a versão atual e salve de novo se quiser sobrescrever."}
      </p>
    </div>
  );
}

/** Cadastro (POST) e edição (PUT com todos os campos editáveis; o imóvel não muda). */
export function ManutencaoForm({ id, inicial, imoveis, motivoImoveis, imovelAtual, salvar = salvarManutencaoAction }: ManutencaoFormProps) {
  const [result, setResult] = useState<ResultadoSalvar | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const form = useForm<ManutencaoFormValues, unknown, ManutencaoDados>({ resolver: zodResolver(manutencaoSchema), defaultValues: inicial });
  const { errors } = form.formState;
  const e = (c: keyof ManutencaoFormValues) => errors[c]?.message;
  const retorno = id ? `/manutencoes/${id}/editar` : "/manutencoes/nova";
  const atual = result && !result.ok && "atual" in result ? result.atual : null;
  const encerradaNoServidor = atual?.encerrada ?? false;

  const onSubmit = form.handleSubmit(() =>
    startTransition(async () => {
      const r = await lock(() => salvar(id, form.getValues()));
      if (r) {
        setResult(r);
        if (!r.ok) applyServerFieldErrors(form.setError, r.fieldErrors, CAMPOS_MANUTENCAO);
      }
    }),
  );

  const semImoveis = id === null && (imoveis === null || imoveis.length === 0);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-5" aria-label={id ? "Editar manutenção" : "Nova manutenção"}>
      <div className="grid gap-4 sm:grid-cols-2">
        {id === null ? (
          <FormField
            id="m-form-imovel"
            label="Imóvel"
            required
            error={e("imovelId")}
            hint={imoveis === null ? (motivoImoveis ?? "Não foi possível consultar os imóveis.") : imoveis.length === 0 ? "Nenhum imóvel vinculado à família." : undefined}
          >
            <select
              {...form.register("imovelId")}
              defaultValue={inicial.imovelId}
              disabled={semImoveis}
              {...fieldA11y("m-form-imovel", { error: e("imovelId"), hint: semImoveis ? "x" : undefined })}
              className={selectClass}
            >
              <option value="">Escolha o imóvel</option>
              {(imoveis ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.nome}
                </option>
              ))}
            </select>
          </FormField>
        ) : (
          <FormField id="m-form-imovel-fixo" label="Imóvel" hint="O imóvel não pode ser alterado depois do cadastro.">
            <Input id="m-form-imovel-fixo" value={imovelAtual ?? ""} readOnly aria-describedby="m-form-imovel-fixo-dica" className="h-10 bg-muted/50" />
          </FormField>
        )}

        <FormField id="m-form-titulo" label="Título" required error={e("titulo")}>
          <Input {...form.register("titulo")} defaultValue={inicial.titulo} maxLength={150} {...fieldA11y("m-form-titulo", { error: e("titulo") })} className="h-10" />
        </FormField>

        <FormField id="m-form-tipo" label="Tipo" required error={e("tipo")}>
          <select {...form.register("tipo")} defaultValue={inicial.tipo} {...fieldA11y("m-form-tipo", { error: e("tipo") })} className={selectClass}>
            {TIPOS_MANUTENCAO.map((t) => (
              <option key={t} value={t}>
                {ROTULO_TIPO_MANUTENCAO[t]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id="m-form-prioridade" label="Prioridade" error={e("prioridade")}>
          <select {...form.register("prioridade")} defaultValue={inicial.prioridade} {...fieldA11y("m-form-prioridade", { error: e("prioridade") })} className={selectClass}>
            {PRIORIDADES_MANUTENCAO.map((p) => (
              <option key={p} value={p}>
                {ROTULO_PRIORIDADE[p]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id="m-form-ambiente" label="Ambiente" error={e("ambiente")} hint="Escolha uma sugestão ou digite.">
          <Input
            {...form.register("ambiente")}
            defaultValue={inicial.ambiente}
            maxLength={100}
            list="m-ambientes"
            autoComplete="off"
            {...fieldA11y("m-form-ambiente", { error: e("ambiente"), hint: "x" })}
            className="h-10"
          />
          <datalist id="m-ambientes">
            {AMBIENTES_SUGERIDOS.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </FormField>

        <FormField id="m-form-valor" label="Valor estimado (R$)" error={e("valorEstimado")} hint="Estimativa; não é valor pago.">
          <Input
            {...form.register("valorEstimado")}
            defaultValue={inicial.valorEstimado}
            inputMode="decimal"
            placeholder="1.250,00"
            {...fieldA11y("m-form-valor", { error: e("valorEstimado"), hint: "x" })}
            className="h-10"
          />
        </FormField>

        <FormField id="m-form-data" label="Data prevista" error={e("dataPrevista")}>
          <Input type="date" {...form.register("dataPrevista")} defaultValue={inicial.dataPrevista} {...fieldA11y("m-form-data", { error: e("dataPrevista") })} className="h-10" />
        </FormField>

        <div className="sm:col-span-2">
          <FormField id="m-form-descricao" label="Descrição" error={e("descricao")}>
            <Textarea {...form.register("descricao")} defaultValue={inicial.descricao} rows={3} {...fieldA11y("m-form-descricao", { error: e("descricao") })} />
          </FormField>
        </div>
        <div className="sm:col-span-2">
          <FormField id="m-form-obs" label="Observações" error={e("observacao")}>
            <Textarea {...form.register("observacao")} defaultValue={inicial.observacao} rows={2} {...fieldA11y("m-form-obs", { error: e("observacao") })} />
          </FormField>
        </div>
      </div>

      <ActionNotice result={result} returnTo={retorno} />
      {atual ? <VersaoAtual v={atual} /> : null}
      {id === null ? (
        <Notice tone="info">A manutenção é criada como &quot;Planejada&quot;. Datas de início e conclusão são registradas pela API nas mudanças de situação.</Notice>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !hydrated || semImoveis || encerradaNoServidor}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
          {id === null ? "Cadastrar manutenção" : atual ? "Salvar mesmo assim" : "Salvar alterações"}
        </Button>
        {atual && id ? (
          <Button asChild variant="outline">
            <Link href={`/manutencoes/${id}`}>
              <RefreshCw aria-hidden="true" />
              Ver versão atual
            </Link>
          </Button>
        ) : null}
        <Button asChild variant="ghost">
          <Link href={id ? `/manutencoes/${id}` : "/manutencoes"}>Cancelar</Link>
        </Button>
      </div>
    </form>
  );
}
