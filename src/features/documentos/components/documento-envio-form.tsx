"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2, Upload } from "lucide-react";

import { ActionNotice } from "@/components/feedback/action-notice";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { selectClass } from "@/components/forms/styles";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actions/result";

import { enviarDocumentoAction } from "../actions";
import { documentoEnvioSchema, validarArquivo } from "../schemas";
import { LIMITE_ENVIO_BYTES, TIPOS_DOCUMENTO, formatBytes } from "../types";

export type Opcao<T> = { id: T; rotulo: string };

export type DocumentoEnvioFormProps = {
  imoveis: Opcao<number>[] | null;
  motivoImoveis?: string | null;
  lancamentos: Opcao<string>[];
  inicial?: { vinculo?: "imovel" | "lancamento"; imovelId?: string; lancamentoId?: string };
  enviar?: (fd: FormData) => Promise<ActionResult>;
};

/** Envio multipart pela Server Action. O arquivo é validado aqui e no servidor. */
export function DocumentoEnvioForm({ imoveis, motivoImoveis, lancamentos, inicial = {}, enviar = enviarDocumentoAction }: DocumentoEnvioFormProps) {
  const [vinculo, setVinculo] = useState<"imovel" | "lancamento">(inicial.vinculo ?? (imoveis && imoveis.length > 0 ? "imovel" : "lancamento"));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const arquivo = fd.get("arquivo");
    const novos: Record<string, string> = {};
    const erroArquivo = validarArquivo(arquivo instanceof File ? arquivo : null);
    if (erroArquivo) novos.arquivo = erroArquivo;
    const parsed = documentoEnvioSchema.safeParse(Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")));
    if (!parsed.success) for (const i of parsed.error.issues) novos[String(i.path[0])] ??= i.message;
    setErros(novos);
    if (Object.keys(novos).length > 0) return;
    startTransition(async () => {
      const r = await lock(() => enviar(fd));
      if (!r) return;
      setResult(r);
      if (!r.ok) setErros(r.fieldErrors);
    });
  }

  const dicaArquivo = `PDF, JPG ou PNG, até ${formatBytes(LIMITE_ENVIO_BYTES)} por este site (a API aceita até 10 MB).`;

  return (
    <form method="post" encType="multipart/form-data" onSubmit={onSubmit} noValidate className="grid gap-5" aria-label="Enviar documento">
      <FormField id="doc-arquivo" label="Arquivo" error={erros.arquivo} hint={dicaArquivo} required>
        <Input
          type="file"
          name="arquivo"
          accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
          {...fieldA11y("doc-arquivo", { hint: dicaArquivo, error: erros.arquivo })}
          className="h-auto py-2"
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="doc-tipo" label="Tipo" error={erros.tipoDocumento} required>
          <select name="tipoDocumento" defaultValue="" {...fieldA11y("doc-tipo", { error: erros.tipoDocumento })} className={selectClass}>
            <option value="" disabled>
              Escolha o tipo
            </option>
            {Object.entries(TIPOS_DOCUMENTO).map(([codigo, rotulo]) => (
              <option key={codigo} value={codigo}>
                {rotulo}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="doc-descricao" label="Descrição" error={erros.descricao} required>
          <Input name="descricao" maxLength={255} {...fieldA11y("doc-descricao", { error: erros.descricao })} className="h-10" />
        </FormField>
      </div>

      <fieldset className="grid gap-3">
        <legend className="mb-1 text-sm font-medium">Refere-se a</legend>
        <div className="flex flex-wrap gap-2">
          {(["imovel", "lancamento"] as const).map((v) => (
            <label key={v} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-accent">
              <input type="radio" name="vinculo" value={v} checked={vinculo === v} onChange={() => setVinculo(v)} className="accent-primary" />
              {v === "imovel" ? "Um imóvel" : "Um lançamento"}
            </label>
          ))}
        </div>
        {vinculo === "imovel" ? (
          <FormField id="doc-imovel" label="Imóvel" error={erros.imovelId} required hint={imoveis === null ? (motivoImoveis ?? "Não foi possível consultar os imóveis.") : undefined}>
            <select name="imovelId" defaultValue={inicial.imovelId ?? ""} disabled={!imoveis} {...fieldA11y("doc-imovel", { error: erros.imovelId })} className={selectClass}>
              <option value="">Escolha o imóvel</option>
              {(imoveis ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.rotulo}
                </option>
              ))}
            </select>
          </FormField>
        ) : (
          <FormField id="doc-lancamento" label="Lançamento" error={erros.lancamentoId} required>
            <select name="lancamentoId" defaultValue={inicial.lancamentoId ?? ""} {...fieldA11y("doc-lancamento", { error: erros.lancamentoId })} className={selectClass}>
              <option value="">Escolha o lançamento</option>
              {lancamentos.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.rotulo}
                </option>
              ))}
            </select>
          </FormField>
        )}
        <input type="hidden" name={vinculo === "imovel" ? "lancamentoId" : "imovelId"} value="" />
      </fieldset>

      <ActionNotice result={result} returnTo="/documentos/novo" />

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !hydrated}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
          Enviar documento
        </Button>
        <Button asChild variant="outline">
          <Link href="/documentos">Cancelar</Link>
        </Button>
      </div>
    </form>
  );
}
