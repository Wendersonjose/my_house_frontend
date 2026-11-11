import Link from "next/link";
import { Users } from "lucide-react";

import { getSpringConfig } from "@/lib/env";
import { getAuthToken } from "@/lib/auth/session";
import { resolveFamilyContext } from "@/lib/family/context";
import { rotuloPapel } from "@/lib/family/selecao";

/**
 * Família em uso no cabeçalho, com link para Configurações (onde se troca).
 * Silencioso quando não há sessão, API ou família: as páginas exibem o
 * estado detalhado.
 */
export async function FamiliaAtual() {
  if (getSpringConfig().status !== "ok") return null;
  const token = await getAuthToken();
  if (!token) return null;
  const ctx = await resolveFamilyContext(token);
  if (ctx.status !== "selecionada") return null;
  const nome = ctx.familia.nome ?? "Família";
  return (
    <Link
      href="/configuracoes#familia"
      className="flex min-w-0 max-w-[9rem] items-center gap-1.5 rounded-lg px-2 py-1 text-sm hover:bg-muted sm:max-w-[16rem]"
      title={`${nome} · ${rotuloPapel(ctx.familia.papel)}${ctx.familias.length > 1 ? " · trocar em Configurações" : ""}`}
    >
      <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="truncate">
        <span className="sr-only">Família atual: </span>
        {nome}
      </span>
      <span className="hidden shrink-0 text-xs text-muted-foreground lg:inline">· {rotuloPapel(ctx.familia.papel)}</span>
    </Link>
  );
}
