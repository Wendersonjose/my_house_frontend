import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Search } from "lucide-react";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { Notice } from "@/components/feedback/notice";
import { selectClass } from "@/components/forms/styles";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import { requireApiScope } from "@/features/familia/scope";
import { listarImoveis } from "@/features/imoveis/api";
import { ImoveisLista } from "@/features/imoveis/components/imoveis-lista";
import { filtrarImoveis } from "@/features/imoveis/format";
import { UFS } from "@/features/imoveis/types";

export const metadata: Metadata = { title: "Imóveis" };

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Conteudo({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const termo = one(params.q).slice(0, 100);
  const ufRaw = one(params.uf).toUpperCase();
  const uf = (UFS as readonly string[]).includes(ufRaw) ? ufRaw : null;
  const retorno = "/imoveis";

  const scope = await requireApiScope(retorno);
  if (!scope.ok) return scope.view;

  const result = await listarImoveis(scope.accessToken);
  if (!result.ok) {
    return <ApiErrorState error={result.error} retryHref={retorno} recurso="os imóveis" sessionAction={<SessionExpiredAction returnTo={retorno} />} />;
  }
  const visiveis = filtrarImoveis(result.data, termo, uf);

  return (
    <div className="grid gap-4">
      <form
        method="get"
        action="/imoveis"
        role="search"
        aria-label="Buscar imóveis"
        className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_8rem_auto] sm:items-end"
      >
        <div className="grid gap-1.5">
          <label htmlFor="imoveis-q" className="text-sm font-medium">
            Buscar <span className="text-xs font-normal text-muted-foreground">(nesta página)</span>
          </label>
          <Input id="imoveis-q" name="q" defaultValue={termo} maxLength={100} placeholder="Nome, cidade, endereço ou matrícula" className="h-9" />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="imoveis-uf" className="text-sm font-medium">
            UF
          </label>
          <select id="imoveis-uf" name="uf" defaultValue={uf ?? ""} className={selectClass}>
            <option value="">Todas</option>
            {UFS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="sm" className="h-9">
            <Search aria-hidden="true" />
            Buscar
          </Button>
          <Button asChild variant="ghost" size="sm" className="h-9">
            <Link href="/imoveis">Limpar</Link>
          </Button>
        </div>
      </form>
      <ImoveisLista imoveis={visiveis} total={result.data.length} filtrado={termo !== "" || uf !== null} />
    </div>
  );
}

export default function ImoveisPage({ searchParams }: PageProps<"/imoveis">) {
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Imóveis"
        description="Aquisição, endereço e registro dos imóveis das famílias das quais você participa."
        actions={
          <Button asChild className="h-9">
            <Link href="/imoveis/novo">
              <Plus aria-hidden="true" />
              Cadastrar imóvel
            </Link>
          </Button>
        }
      />
      <Notice tone="info">
        A API lista os imóveis de todas as famílias em que você é membro ativo, sem indicar a família de cada um. A busca
        filtra apenas os imóveis já carregados.
      </Notice>
      <Suspense
        fallback={
          <div role="status" aria-live="polite" className="grid gap-4">
            <span className="sr-only">Carregando imóveis…</span>
            <Skeleton className="h-24 rounded-xl" />
            <div className="grid gap-3 md:grid-cols-2">
              <Skeleton className="h-48 rounded-xl" />
              <Skeleton className="h-48 rounded-xl" />
            </div>
          </div>
        }
      >
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
