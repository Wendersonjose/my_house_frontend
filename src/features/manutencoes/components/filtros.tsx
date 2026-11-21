import Link from "next/link";
import { Filter, Info } from "lucide-react";

import { selectClass } from "@/components/forms/styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { ORDENACOES, ROTULO_ORDENACAO, type FiltrosManutencao } from "../regras";
import {
  PRIORIDADES_MANUTENCAO,
  ROTULO_PRIORIDADE,
  ROTULO_STATUS_MANUTENCAO,
  ROTULO_TIPO_MANUTENCAO,
  STATUS_MANUTENCAO,
  TIPOS_MANUTENCAO,
} from "../types";

function Campo({ id, rotulo, children }: { id: string; rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {rotulo}
      </label>
      {children}
    </div>
  );
}

/**
 * Formulário GET (funciona sem JavaScript). A API não tem filtros nem
 * paginação para manutenções: tudo é aplicado nesta página sobre a lista
 * completa devolvida pela API. Nenhum parâmetro é enviado ao backend.
 */
export function FiltrosManutencoes({
  filtros: f,
  imoveis,
  ambientes,
}: {
  filtros: FiltrosManutencao;
  imoveis: { id: number; nome: string }[];
  ambientes: string[];
}) {
  return (
    <form method="get" action="/manutencoes" role="search" aria-label="Filtros de manutenções" className="grid gap-3 rounded-xl border bg-card p-4">
      {f.visao === "kanban" ? <input type="hidden" name="visao" value="kanban" /> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Campo id="m-q" rotulo="Título">
          <Input id="m-q" name="q" defaultValue={f.q} maxLength={150} placeholder="Buscar pelo título" className="h-9" />
        </Campo>
        <Campo id="m-imovel" rotulo="Imóvel">
          <select id="m-imovel" name="imovel" defaultValue={f.imovelId === null ? "" : String(f.imovelId)} className={selectClass}>
            <option value="">Todos os imóveis</option>
            {imoveis.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="m-ambiente" rotulo="Ambiente">
          <select id="m-ambiente" name="ambiente" defaultValue={f.ambiente} className={selectClass}>
            <option value="">Todos os ambientes</option>
            {ambientes.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="m-tipo" rotulo="Tipo">
          <select id="m-tipo" name="tipo" defaultValue={f.tipo ?? ""} className={selectClass}>
            <option value="">Todos os tipos</option>
            {TIPOS_MANUTENCAO.map((t) => (
              <option key={t} value={t}>
                {ROTULO_TIPO_MANUTENCAO[t]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="m-prioridade" rotulo="Prioridade">
          <select id="m-prioridade" name="prioridade" defaultValue={f.prioridade ?? ""} className={selectClass}>
            <option value="">Todas</option>
            {PRIORIDADES_MANUTENCAO.map((p) => (
              <option key={p} value={p}>
                {ROTULO_PRIORIDADE[p]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="m-status" rotulo="Situação">
          <select id="m-status" name="status" defaultValue={f.status ?? ""} className={selectClass}>
            <option value="">Todas</option>
            {STATUS_MANUTENCAO.map((s) => (
              <option key={s} value={s}>
                {ROTULO_STATUS_MANUTENCAO[s]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="m-ordem" rotulo="Ordenar por">
          <select id="m-ordem" name="ordem" defaultValue={f.ordem} className={selectClass}>
            {ORDENACOES.map((o) => (
              <option key={o} value={o}>
                {ROTULO_ORDENACAO[o]}
              </option>
            ))}
          </select>
        </Campo>
        <div className="flex items-end">
          <label className="flex h-9 items-center gap-2 text-sm">
            <input type="checkbox" name="atrasadas" value="1" defaultChecked={f.atrasadas} className="size-4 accent-primary" />
            Somente atrasadas
          </label>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" className="h-9">
          <Filter aria-hidden="true" />
          Aplicar
        </Button>
        <Button asChild variant="ghost" size="sm" className="h-9">
          <Link href={f.visao === "kanban" ? "/manutencoes?visao=kanban" : "/manutencoes"}>Limpar filtros</Link>
        </Button>
        <p className="flex min-w-0 basis-full items-start gap-1.5 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Os filtros e a ordenação são aplicados nesta página sobre todas as manutenções devolvidas pela API.
        </p>
      </div>
    </form>
  );
}
