import { CircleCheck, CircleX, LogOut, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { sair } from "@/features/auth/actions";
import { requireAccessToken } from "@/lib/auth/session";
import { getSpringConfig, getSupabaseConfig } from "@/lib/env";
import { resolveFamilyContext, type FamilyContext } from "@/lib/family/context";

type Item = { rotulo: string; ok: boolean | "aviso"; detalhe: string };

const FAMILIA_TEXTO: Record<FamilyContext["status"], string> = {
  selecionada: "Definida pela configuração de homologação (o vínculo é confirmado pela API).",
  indisponivel: "Ainda não identificada: a API não oferece descoberta de famílias.",
};

function Linha({ rotulo, ok, detalhe }: Item) {
  const Icon = ok === true ? CircleCheck : ok === "aviso" ? TriangleAlert : CircleX;
  const cor = ok === true ? "text-income" : ok === "aviso" ? "text-warning" : "text-destructive";
  return (
    <div className="flex items-start gap-3 py-3">
      <Icon className={`mt-0.5 size-4 shrink-0 ${cor}`} aria-hidden="true" />
      <div className="grid gap-0.5">
        <dt className="text-sm font-medium">{rotulo}</dt>
        <dd className="text-sm text-muted-foreground">{detalhe}</dd>
      </div>
    </div>
  );
}

/** Conta autenticada e situação da integração. Não exibe URLs, chaves nem tokens. */
export async function SituacaoIntegracao() {
  const auth = await requireAccessToken("/configuracoes");
  const spring = getSpringConfig();
  const familia = await resolveFamilyContext();

  const itens: Item[] = [
    {
      rotulo: "Autenticação",
      ok: auth.status === "ok" && getSupabaseConfig() !== null,
      detalhe: auth.status === "ok" ? "Sessão válida (verificada no servidor)." : "Autenticação não configurada.",
    },
    {
      rotulo: "API",
      ok: spring.status === "ok",
      detalhe: spring.status === "ok" ? "Endereço configurado no servidor." : "SPRING_API_BASE_URL ausente ou inválida.",
    },
    {
      rotulo: "Família",
      ok: familia.status === "selecionada" ? true : "aviso",
      detalhe: FAMILIA_TEXTO[familia.status],
    },
  ];

  return (
    <div className="grid gap-4">
      {auth.status === "ok" ? (
        <div className="flex flex-col gap-3 rounded-lg bg-muted/60 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 text-sm">
            <span className="text-muted-foreground">Conectado como </span>
            <span className="break-all font-medium">{auth.user.email ?? "usuário autenticado"}</span>
          </p>
          <form action={sair}>
            <Button type="submit" variant="outline" size="sm">
              <LogOut aria-hidden="true" />
              Sair
            </Button>
          </form>
        </div>
      ) : null}
      <dl className="divide-y">
        {itens.map((item) => (
          <Linha key={item.rotulo} {...item} />
        ))}
      </dl>
    </div>
  );
}
