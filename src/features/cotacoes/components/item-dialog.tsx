"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Loader2, Pencil, Plus, Save } from "lucide-react";

import { ActionNotice } from "@/components/feedback/action-notice";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { applyServerFieldErrors } from "@/components/forms/server-errors";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ActionFailure, ActionResult } from "@/lib/actions/result";
import { formatBRL, parseBRLInput } from "@/lib/money";
import { parseQuantidadeBR, subtotalPrevisto } from "@/lib/quantidade";

import { salvarItemAction } from "../actions";
import { useLimparAviso } from "./use-limpar-aviso";
import { CAMPOS_ITEM, LIMITE_MONETARIO, itemSchema, valoresIniciaisItem, type ItemDados, type ItemFormValues } from "../schemas";
import { UNIDADES_SUGERIDAS, type CotacaoItem } from "../types";

export type SalvarItem = (m: string, c: string, itemId: string | null, v: ItemFormValues) => Promise<ActionResult>;

/** Prévia do subtotal enquanto o usuário digita; o valor oficial é o da API. */
function Previa({ quantidade, valorUnitario }: { quantidade: string; valorUnitario: string }) {
  const q = parseQuantidadeBR(quantidade ?? "");
  const v = parseBRLInput(valorUnitario ?? "");
  const subtotal = q !== null && v !== null && q > BigInt(0) ? subtotalPrevisto(q, v) : null;
  return (
    <p className="text-sm" aria-live="polite">
      <span className="text-muted-foreground">Prévia do subtotal: </span>
      <span className="tabular font-medium">{subtotal === null ? "—" : subtotal > LIMITE_MONETARIO ? "acima do limite" : formatBRL(subtotal)}</span>
      <span className="block text-xs text-muted-foreground">Arredondado para 2 casas, como na API. O subtotal oficial é o devolvido pela API.</span>
    </p>
  );
}

/**
 * Adicionar ou editar UM item (uma requisição por item). Em caso de sucesso
 * o diálogo fecha e a página é recarregada com o total recalculado pela
 * API; em caso de erro, os dados digitados ficam no formulário.
 */
export function ItemDialog({
  manutencaoId,
  cotacaoId,
  item,
  salvar = salvarItemAction,
}: {
  manutencaoId: string;
  cotacaoId: string;
  /** null = novo item. */
  item: CotacaoItem | null;
  salvar?: SalvarItem;
}) {
  const [open, setOpen] = useState(false);
  const [erro, setErro] = useState<ActionFailure | null>(null);
  const [sucesso, setSucesso] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();
  const limparAviso = useLimparAviso();
  const form = useForm<ItemFormValues, unknown, ItemDados>({ resolver: zodResolver(itemSchema), defaultValues: valoresIniciaisItem(item) });
  const [quantidade, valorUnitario] = useWatch({ control: form.control, name: ["quantidade", "valorUnitario"] });
  const { errors } = form.formState;
  const e = (c: keyof ItemFormValues) => errors[c]?.message;
  const p = item ? `item-${item.id}` : `item-novo-${cotacaoId}`;
  const lista = `${p}-unidades`;

  const abrir = (next: boolean) => {
    if (pending) return;
    if (next) {
      // Sempre parte dos dados atuais da API.
      form.reset(valoresIniciaisItem(item));
      setErro(null);
      setSucesso(null);
    }
    setOpen(next);
  };

  const onSubmit = form.handleSubmit(() =>
    startTransition(async () => {
      setErro(null);
      const r = await lock(() => salvar(manutencaoId, cotacaoId, item?.id ?? null, form.getValues()));
      if (!r) return;
      limparAviso();
      if (r.ok) {
        setSucesso(r);
        setOpen(false);
        return;
      }
      setErro(r);
      applyServerFieldErrors(form.setError, r.fieldErrors, CAMPOS_ITEM);
    }),
  );

  return (
    <div className="grid justify-items-start gap-2">
      <Dialog open={open} onOpenChange={abrir}>
        <DialogTrigger asChild>
          {item ? (
            <Button type="button" variant="ghost" size="sm" disabled={!hydrated} aria-label={`Editar o item ${item.descricao}`}>
              <Pencil aria-hidden="true" />
              Editar
            </Button>
          ) : (
            <Button type="button" size="sm" disabled={!hydrated}>
              <Plus aria-hidden="true" />
              Adicionar item
            </Button>
          )}
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{item ? "Editar item" : "Adicionar item"}</DialogTitle>
            <DialogDescription>Informe quantidade e valor unitário; a API calcula o subtotal e o total da cotação.</DialogDescription>
          </DialogHeader>
          <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4" aria-label={item ? "Editar item da cotação" : "Adicionar item à cotação"}>
            <FormField id={`${p}-descricao`} label="Descrição" required error={e("descricao")}>
              <Input {...form.register("descricao")} maxLength={200} autoComplete="off" {...fieldA11y(`${p}-descricao`, { error: e("descricao") })} className="h-10" />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id={`${p}-marca`} label="Marca" error={e("marca")}>
                <Input {...form.register("marca")} maxLength={100} autoComplete="off" {...fieldA11y(`${p}-marca`, { error: e("marca") })} className="h-10" />
              </FormField>
              <FormField id={`${p}-unidade`} label="Unidade" required error={e("unidade")} hint="Ex.: UN, LOTE, SERV, KG, M, M2, M3, L.">
                <Input
                  {...form.register("unidade")}
                  maxLength={20}
                  list={lista}
                  autoComplete="off"
                  {...fieldA11y(`${p}-unidade`, { error: e("unidade"), hint: "x" })}
                  className="h-10"
                />
                <datalist id={lista}>
                  {UNIDADES_SUGERIDAS.map((u) => (
                    <option key={u.valor} value={u.valor}>
                      {u.rotulo}
                    </option>
                  ))}
                </datalist>
              </FormField>
              <FormField id={`${p}-quantidade`} label="Quantidade" required error={e("quantidade")} hint="Até 3 casas decimais.">
                <Input
                  {...form.register("quantidade")}
                  inputMode="decimal"
                  placeholder="240"
                  {...fieldA11y(`${p}-quantidade`, { error: e("quantidade"), hint: "x" })}
                  className="h-10"
                />
              </FormField>
              <FormField id={`${p}-valor`} label="Valor unitário (R$)" required error={e("valorUnitario")}>
                <Input
                  {...form.register("valorUnitario")}
                  inputMode="decimal"
                  placeholder="4,00"
                  {...fieldA11y(`${p}-valor`, { error: e("valorUnitario") })}
                  className="h-10"
                />
              </FormField>
            </div>
            <Previa quantidade={quantidade} valorUnitario={valorUnitario} />
            <div aria-live="polite">
              <ActionNotice result={erro} returnTo={`/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}`} />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="ghost" disabled={pending}>
                  Cancelar
                </Button>
              </DialogClose>
              <Button type="submit" disabled={pending || !hydrated}>
                {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
                {item ? "Salvar item" : "Adicionar item"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <div aria-live="polite" className="w-full">
        <ActionNotice result={sucesso} returnTo={`/manutencoes/${manutencaoId}/cotacoes/${cotacaoId}`} />
      </div>
    </div>
  );
}
