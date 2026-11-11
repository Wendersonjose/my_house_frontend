import Link from "next/link";
import { Building2, ChevronRight, MapPin } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { formatBRL, formatDecimalBR } from "@/lib/money";

import { enderecoResumido } from "../format";
import type { Imovel } from "../types";

function Dado({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="tabular truncate text-sm font-medium">{children}</dd>
    </div>
  );
}

const nd = <span className="font-normal text-muted-foreground">—</span>;

/** Cartões de imóveis: funcionam do celular ao desktop sem rolagem lateral. */
export function ImoveisLista({ imoveis, total, filtrado }: { imoveis: Imovel[]; total: number; filtrado: boolean }) {
  if (imoveis.length === 0) {
    return (
      <StatusPanel icon={Building2} title={total === 0 ? "Nenhum imóvel cadastrado" : "Nenhum imóvel encontrado"} role="status" headingLevel={2}>
        <p>
          {total === 0
            ? "Ainda não há imóveis vinculados às famílias das quais você participa."
            : "Nenhum imóvel carregado corresponde à busca. Limpe os filtros para ver todos."}
        </p>
      </StatusPanel>
    );
  }

  return (
    <section aria-labelledby="imoveis-titulo" className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="imoveis-titulo" className="text-base font-semibold">
          Imóveis
        </h2>
        <p role="status" className="text-xs text-muted-foreground">
          {filtrado ? `${imoveis.length} de ${total} (busca nesta página)` : `${total} ${total === 1 ? "imóvel" : "imóveis"}`}
        </p>
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {imoveis.map((i) => {
          const endereco = enderecoResumido(i);
          return (
            <li key={i.id}>
              <Link
                href={`/imoveis/${i.id}`}
                data-slot="card"
                className="grid h-full gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="grid min-w-0 gap-1">
                    <span className="font-semibold wrap-anywhere">{i.descricao}</span>
                    <span className="text-xs text-muted-foreground">{i.tipoImovel ?? "Tipo não informado"}</span>
                  </div>
                  <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </div>
                <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 wrap-anywhere">{endereco ?? "Endereço não informado"}</span>
                </p>
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Dado rotulo="Valor do imóvel">{i.valorImovel !== null ? formatBRL(i.valorImovel) : nd}</Dado>
                  <Dado rotulo="Entrada">{i.valorEntrada !== null ? formatBRL(i.valorEntrada) : nd}</Dado>
                  <Dado rotulo="Financiado">{i.valorFinanciado !== null ? formatBRL(i.valorFinanciado) : nd}</Dado>
                  <Dado rotulo="Terreno">{i.areaTerreno !== null ? `${formatDecimalBR(i.areaTerreno)} m²` : nd}</Dado>
                  <Dado rotulo="Construída">{i.areaConstruida !== null ? `${formatDecimalBR(i.areaConstruida)} m²` : nd}</Dado>
                </dl>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
