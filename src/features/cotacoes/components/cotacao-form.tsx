"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2, Plus, Save } from "lucide-react";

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
import type { ActionResult } from "@/lib/actions/result";

import { salvarCotacaoAction } from "../actions";
import { CAMPOS_COTACAO, cotacaoSchema, type CotacaoDados, type CotacaoFormValues } from "../schemas";
import { FornecedorDialog, type CadastrarFornecedor } from "./fornecedor-dialog";

export type CotacaoFormProps = {
  manutencaoId: string;
  /** null = cadastro. */
  cotacaoId: string | null;
  inicial: CotacaoFormValues;
  /** Fornecedores da família; null = não foi possível consultar (com `motivoFornecedores`). */
  fornecedores: { id: string; nome: string }[] | null;
  motivoFornecedores?: string | null;
  /** Na edição, nome do fornecedor (que não pode ser alterado). */
  fornecedorAtual?: string;
  salvar?: (m: string, c: string | null, v: CotacaoFormValues) => Promise<ActionResult>;
  cadastrarFornecedor?: CadastrarFornecedor;
};

/**
 * Cadastro (POST) e edição (PUT) da cotação. O valor total não é digitado:
 * ele é a soma dos itens, calculada pela API. Os itens são adicionados no
 * detalhe da cotação, um por vez, depois do cadastro.
 */
export function CotacaoForm({
  manutencaoId,
  cotacaoId,
  inicial,
  fornecedores: iniciais,
  motivoFornecedores,
  fornecedorAtual,
  salvar = salvarCotacaoAction,
  cadastrarFornecedor,
}: CotacaoFormProps) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [fornecedores, setFornecedores] = useState(iniciais);
  const [dialogo, setDialogo] = useState(false);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const cadastro = cotacaoId === null;
  const escolher = useRef<string | null>(null);
  // Na edição o fornecedorId atual segue nos valores, mas a Server Action não o envia no PUT.
  const form = useForm<CotacaoFormValues, unknown, CotacaoDados>({ resolver: zodResolver(cotacaoSchema), defaultValues: inicial });
  // Escolhe o fornecedor recém-cadastrado depois que o <option> dele existir.
  useEffect(() => {
    const id = escolher.current;
    if (id && fornecedores?.some((f) => f.id === id)) {
      escolher.current = null;
      form.setValue("fornecedorId", id, { shouldValidate: true });
    }
  }, [fornecedores, form]);
  const { errors } = form.formState;
  const e = (c: keyof CotacaoFormValues) => errors[c]?.message;
  const retorno = cadastro ? `/manutencoes/${manutencaoId}/cotacoes/nova` : `/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}/editar`;
  const voltar = cadastro ? `/manutencoes/${manutencaoId}/cotacoes` : `/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}`;

  const onSubmit = form.handleSubmit(() =>
    startTransition(async () => {
      setResult(null);
      const r = await lock(() => salvar(manutencaoId, cotacaoId, form.getValues()));
      if (r) {
        setResult(r);
        if (!r.ok) applyServerFieldErrors(form.setError, r.fieldErrors, CAMPOS_COTACAO);
      }
    }),
  );

  const semFornecedores = cadastro && fornecedores === null;

  return (
    <>
      <form method="post" onSubmit={onSubmit} noValidate className="grid gap-5" aria-label={cadastro ? "Nova cotação" : "Editar cotação"}>
        <div className="grid gap-4 sm:grid-cols-2">
          {cadastro ? (
            <div className="grid gap-2 sm:col-span-2">
              <FormField
                id="c-form-fornecedor"
                label="Fornecedor"
                required
                error={e("fornecedorId")}
                hint={
                  fornecedores === null
                    ? (motivoFornecedores ?? "Não foi possível consultar os fornecedores.")
                    : fornecedores.length === 0
                      ? "Nenhum fornecedor cadastrado nesta família. Cadastre o primeiro."
                      : undefined
                }
              >
                <select
                  {...form.register("fornecedorId")}
                  disabled={semFornecedores}
                  {...fieldA11y("c-form-fornecedor", { error: e("fornecedorId"), hint: fornecedores === null || fornecedores.length === 0 ? "x" : undefined })}
                  className={selectClass}
                >
                  <option value="">Escolha o fornecedor</option>
                  {(fornecedores ?? []).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nome}
                    </option>
                  ))}
                </select>
              </FormField>
              {fornecedores !== null ? (
                <div>
                  <Button type="button" variant="outline" size="sm" disabled={!hydrated || pending} onClick={() => setDialogo(true)}>
                    <Plus aria-hidden="true" />
                    Novo fornecedor
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="sm:col-span-2">
              <FormField id="c-form-fornecedor-fixo" label="Fornecedor" hint="O fornecedor não pode ser alterado depois do cadastro.">
                <Input id="c-form-fornecedor-fixo" value={fornecedorAtual ?? ""} readOnly aria-describedby="c-form-fornecedor-fixo-dica" className="h-10 bg-muted/50" />
              </FormField>
            </div>
          )}

          <FormField id="c-form-numero" label="Número do orçamento" error={e("numeroOrcamento")}>
            <Input {...form.register("numeroOrcamento")} maxLength={60} autoComplete="off" {...fieldA11y("c-form-numero", { error: e("numeroOrcamento") })} className="h-10" />
          </FormField>

          <FormField id="c-form-data" label="Data da cotação" required error={e("dataCotacao")}>
            <Input type="date" {...form.register("dataCotacao")} {...fieldA11y("c-form-data", { error: e("dataCotacao") })} className="h-10" />
          </FormField>

          <div className="sm:col-span-2">
            <FormField id="c-form-obs" label="Observações" error={e("observacao")} hint="Condições, prazo de entrega, forma de pagamento, validade da proposta… Até 5.000 caracteres.">
              <Textarea {...form.register("observacao")} rows={3} {...fieldA11y("c-form-obs", { error: e("observacao"), hint: "x" })} />
            </FormField>
          </div>
        </div>

        <div aria-live="polite">
          <ActionNotice result={result} returnTo={retorno} />
        </div>
        {cadastro ? (
          <Notice tone="info">O valor total é calculado pela API a partir dos itens. Depois de cadastrar, você poderá adicionar os itens da proposta.</Notice>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending || !hydrated || semFornecedores}>
            {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
            {cadastro ? "Cadastrar cotação" : "Salvar alterações"}
          </Button>
          <Button asChild variant="ghost">
            <Link href={voltar}>Cancelar</Link>
          </Button>
        </div>
      </form>

      {cadastro && fornecedores !== null ? (
        <FornecedorDialog
          open={dialogo}
          onOpenChange={setDialogo}
          retorno={retorno}
          cadastrar={cadastrarFornecedor}
          onCriado={(f, mensagem) => {
            setFornecedores((atual) => [...(atual ?? []).filter((x) => x.id !== f.id), f].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
            escolher.current = f.id;
            setResult({ ok: true, message: mensagem, data: undefined });
          }}
        />
      ) : null}
    </>
  );
}
