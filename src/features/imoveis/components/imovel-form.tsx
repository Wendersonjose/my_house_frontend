"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type UseFormRegister } from "react-hook-form";
import { Loader2, Save } from "lucide-react";

import { ActionNotice } from "@/components/feedback/action-notice";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { applyServerFieldErrors } from "@/components/forms/server-errors";
import { selectClass } from "@/components/forms/styles";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/actions/result";

import { atualizarImovelAction, cadastrarImovelAction } from "../actions";
import { CAMPOS_IMOVEL, imovelSchema, type ImovelDados, type ImovelFormValues } from "../schemas";
import { TIPOS_IMOVEL_SUGERIDOS, UFS } from "../types";

type Campo = keyof ImovelFormValues;

type CampoProps = {
  nome: Campo;
  rotulo: string;
  register: UseFormRegister<ImovelFormValues>;
  erro?: string;
  dica?: string;
  obrigatorio?: boolean;
  max?: number;
  tipo?: "text" | "date";
  inputMode?: "decimal";
  list?: string;
  placeholder?: string;
  defaultValue: string;
};

function CampoTexto({ nome, rotulo, register, erro, dica, obrigatorio, max, tipo = "text", inputMode, list, placeholder, defaultValue }: CampoProps) {
  const id = `imovel-${nome}`;
  return (
    <FormField id={id} label={rotulo} error={erro} hint={dica} required={obrigatorio}>
      <Input
        {...register(nome)}
        {...fieldA11y(id, { hint: dica, error: erro })}
        defaultValue={defaultValue}
        type={tipo}
        maxLength={max}
        inputMode={inputMode}
        list={list}
        placeholder={placeholder}
        autoComplete="off"
        className="h-10"
      />
    </FormField>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4 rounded-lg border p-4">
      <legend className="px-1 text-sm font-semibold">{titulo}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export type ImovelFormProps = {
  /** null = cadastro. */
  id: number | null;
  inicial: ImovelFormValues;
  salvar?: (id: number | null, v: ImovelFormValues) => Promise<ActionResult>;
};

const salvarPadrao = (id: number | null, v: ImovelFormValues) =>
  id === null ? cadastrarImovelAction(v) : atualizarImovelAction(String(id), v);

/** Cadastro (POST com DTO completo) e edição (PATCH só com o que mudou). */
export function ImovelForm({ id, inicial, salvar = salvarPadrao }: ImovelFormProps) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const form = useForm<ImovelFormValues, unknown, ImovelDados>({ resolver: zodResolver(imovelSchema), defaultValues: inicial });
  const { errors } = form.formState;
  const retorno = id === null ? "/imoveis/novo" : `/imoveis/${id}/editar`;

  const onSubmit = form.handleSubmit(() =>
    startTransition(async () => {
      const r = await lock(() => salvar(id, form.getValues()));
      if (r) {
        setResult(r);
        if (!r.ok) applyServerFieldErrors(form.setError, r.fieldErrors, CAMPOS_IMOVEL);
      }
    }),
  );

  const p = (nome: Campo) => ({ nome, register: form.register, erro: errors[nome]?.message, defaultValue: inicial[nome] });
  const decimal = { inputMode: "decimal" as const };

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-5" aria-label={id === null ? "Cadastrar imóvel" : "Editar imóvel"}>
      <Grupo titulo="Identificação">
        <CampoTexto {...p("descricao")} rotulo="Descrição" obrigatorio max={150} placeholder="Ex.: Casa da praia" />
        <CampoTexto {...p("tipoImovel")} rotulo="Tipo" max={100} list="imovel-tipos" dica="Escolha uma sugestão ou digite." />
        <datalist id="imovel-tipos">
          {TIPOS_IMOVEL_SUGERIDOS.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </Grupo>

      <Grupo titulo="Aquisição">
        <CampoTexto {...p("valorImovel")} {...decimal} rotulo="Valor do imóvel (R$)" obrigatorio placeholder="350.000,00" />
        <CampoTexto {...p("dataCompra")} rotulo="Data da compra" tipo="date" />
        <CampoTexto {...p("valorEntrada")} {...decimal} rotulo="Entrada (R$)" placeholder="70.000,00" />
        <CampoTexto {...p("valorFinanciado")} {...decimal} rotulo="Valor financiado (R$)" placeholder="280.000,00" />
      </Grupo>

      <Grupo titulo="Endereço">
        <CampoTexto {...p("logradouro")} rotulo="Logradouro" max={200} />
        <CampoTexto {...p("numero")} rotulo="Número" max={30} />
        <CampoTexto {...p("cidade")} rotulo="Cidade" max={100} />
        <FormField id="imovel-uf" label="UF" error={errors.uf?.message}>
          <select {...form.register("uf")} {...fieldA11y("imovel-uf", { error: errors.uf?.message })} defaultValue={inicial.uf} className={selectClass}>
            <option value="">Não informada</option>
            {UFS.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </select>
        </FormField>
        <CampoTexto {...p("loteamento")} rotulo="Loteamento" max={150} />
        <div className="grid grid-cols-2 gap-4">
          <CampoTexto {...p("quadra")} rotulo="Quadra" max={30} />
          <CampoTexto {...p("lote")} rotulo="Lote" max={30} />
        </div>
      </Grupo>

      <Grupo titulo="Dados cartoriais">
        <CampoTexto {...p("matricula")} rotulo="Matrícula" max={50} />
        <CampoTexto {...p("cartorio")} rotulo="Cartório" max={200} />
        <CampoTexto {...p("cnm")} rotulo="CNM" max={50} dica="Código Nacional de Matrícula." />
        <CampoTexto {...p("cadastroMunicipal")} rotulo="Cadastro municipal" max={80} />
        <CampoTexto {...p("numeroHabiteSe")} rotulo="Número do Habite-se" max={50} />
        <CampoTexto {...p("dataHabiteSe")} rotulo="Data do Habite-se" tipo="date" />
      </Grupo>

      <Grupo titulo="Características">
        <CampoTexto {...p("areaTerreno")} {...decimal} rotulo="Área do terreno (m²)" placeholder="250,00" />
        <CampoTexto {...p("areaConstruida")} {...decimal} rotulo="Área construída (m²)" placeholder="120,00" />
      </Grupo>

      <FormField id="imovel-observacao" label="Observações" error={errors.observacao?.message}>
        <Textarea
          {...form.register("observacao")}
          {...fieldA11y("imovel-observacao", { error: errors.observacao?.message })}
          defaultValue={inicial.observacao}
          maxLength={2000}
          rows={3}
        />
      </FormField>

      <ActionNotice result={result} returnTo={retorno} />

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !hydrated}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
          {id === null ? "Cadastrar imóvel" : "Salvar alterações"}
        </Button>
        <Button asChild variant="outline">
          <Link href={id === null ? "/imoveis" : `/imoveis/${id}`}>Cancelar</Link>
        </Button>
      </div>
    </form>
  );
}
