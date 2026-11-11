"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, Users } from "lucide-react";

import { ActionNotice } from "@/components/feedback/action-notice";
import { useHydrated } from "@/components/forms/use-hydrated";
import { useSubmitLock } from "@/components/forms/use-submit-lock";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions/result";

import { selecionarFamiliaAction } from "../actions";

export type OpcaoFamilia = { familiaId: string; nome: string | null; papel: string };

/**
 * Lista das famílias devolvidas por GET /familias/minhas. Só identificadores
 * dessa lista são enviados; o servidor confere de novo antes de gravar.
 */
export function FamiliaSeletor({
  familias,
  atual,
  destino,
  selecionar = selecionarFamiliaAction,
}: {
  familias: OpcaoFamilia[];
  atual: string | null;
  /** Caminho interno após a escolha (padrão: painel). */
  destino?: string;
  selecionar?: (id: string, destino?: string) => Promise<ActionResult>;
}) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pendente, setPendente] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const lock = useSubmitLock();

  return (
    <div className="grid gap-3">
      <ul className="grid gap-2" aria-label="Famílias com vínculo ativo">
        {familias.map((f) => {
          const ehAtual = f.familiaId === atual;
          return (
            <li key={f.familiaId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2">
              <span className="flex min-w-0 items-center gap-2">
                <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="grid min-w-0">
                  <span className="truncate text-sm font-medium">{f.nome ?? "Família sem nome"}</span>
                  <span className="text-xs text-muted-foreground">{f.papel}</span>
                </span>
              </span>
              {ehAtual ? (
                <span className="flex items-center gap-1 text-xs font-medium text-primary">
                  <Check className="size-3.5" aria-hidden="true" />
                  Família atual
                </span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending || !hydrated}
                  aria-label={`Usar a família ${f.nome ?? "sem nome"}`}
                  onClick={() =>
                    startTransition(async () => {
                      setPendente(f.familiaId);
                      const r = await lock(() => selecionar(f.familiaId, destino));
                      if (r) setResult(r);
                      setPendente(null);
                    })
                  }
                >
                  {pendente === f.familiaId ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                  Usar esta família
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <ActionNotice result={result} returnTo={destino ?? "/painel"} />
    </div>
  );
}
