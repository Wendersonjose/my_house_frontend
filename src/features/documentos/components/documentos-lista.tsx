import Link from "next/link";
import { ChevronRight, Download, FileText } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { formatInstant } from "@/lib/dates";

import { FORMATOS_ACEITOS, formatBytes, rotuloTipoDocumento, type Documento } from "../types";

export type NomesVinculo = { imoveis: Map<number, string>; lancamentos: Map<string, string> };

export function rotuloVinculo(d: Documento, nomes: NomesVinculo): string {
  if (d.imovelId !== null) return `Imóvel: ${nomes.imoveis.get(d.imovelId) ?? `#${d.imovelId}`}`;
  if (d.lancamentoId !== null) return `Lançamento: ${nomes.lancamentos.get(d.lancamentoId) ?? "fora do recorte carregado"}`;
  return "Sem vínculo informado";
}

const formato = (mime: string) => (FORMATOS_ACEITOS as Record<string, string>)[mime] ?? mime;

export function DocumentosLista({ documentos, total, nomes }: { documentos: Documento[]; total: number; nomes: NomesVinculo }) {
  if (documentos.length === 0) {
    return (
      <StatusPanel icon={FileText} title={total === 0 ? "Nenhum documento enviado" : "Nenhum documento encontrado"} role="status" headingLevel={2}>
        <p>{total === 0 ? "Envie contratos, escrituras e comprovantes da família." : "Nenhum documento carregado corresponde aos filtros."}</p>
      </StatusPanel>
    );
  }
  return (
    <section aria-labelledby="docs-titulo" className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="docs-titulo" className="text-base font-semibold">
          Documentos
        </h2>
        <p role="status" className="text-xs text-muted-foreground">
          {documentos.length === total ? `${total} ${total === 1 ? "documento" : "documentos"}` : `${documentos.length} de ${total} (filtro nesta página)`}
        </p>
      </div>
      <ul data-slot="card" className="divide-y rounded-xl border bg-card">
        {documentos.map((d) => (
          <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3">
            <Link href={`/documentos/${d.id}`} className="grid min-w-0 gap-1 rounded-md hover:bg-muted/40">
              <span className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="font-medium wrap-anywhere">{d.descricao}</span>
                <span className="inline-flex rounded-full border px-2 py-0.5 text-xs text-muted-foreground">{rotuloTipoDocumento(d.tipoDocumento)}</span>
              </span>
              <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                <span className="min-w-0 wrap-anywhere">{d.nomeOriginal}</span>
                <span>
                  {formato(d.mimeType)} · {formatBytes(d.tamanhoBytes)}
                </span>
                <span>{rotuloVinculo(d, nomes)}</span>
                {d.criadoEm ? <span>Enviado em {formatInstant(d.criadoEm)}</span> : null}
              </span>
            </Link>
            <span className="flex items-center gap-1">
              <a
                href={`/documentos/${d.id}/arquivo`}
                className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Baixar ${d.nomeOriginal}`}
              >
                <Download className="size-4" aria-hidden="true" />
              </a>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
