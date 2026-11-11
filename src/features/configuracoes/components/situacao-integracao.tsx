import { CircleCheck, CircleX, LogOut, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { sair } from "@/features/auth/actions";
import { requireAccessToken } from "@/lib/auth/session";
import { getSpringConfig, getSupabaseConfig } from "@/lib/env";
import { FamiliaSeletor } from "@/features/familia/components/familia-seletor";
import { resolveFamilyContext, type FamilyContext } from "@/lib/family/context";
import { rotuloPapel } from "@/lib/family/selecao";

type Item = { rotulo: string; ok: boolean | "aviso"; detalhe: string };

function textoFamilia(c: FamilyContext | null): Pick<Item, "ok" | "detalhe"> {
  if (!c) return { ok: false, detalhe: "Não verificada: a sessão ou a API não estão configuradas." };
  switch (c.status) {
    case "selecionada":
      return {
        ok: true,
        detalhe: `${c.familia.nome ?? "Família sem nome"} · ${rotuloPapel(c.familia.papel)}${c.automatica ? " (seleção automática: único vínculo ativo)" : ""}. O vínculo é confirmado pela API em cada requisição.`,
      };
    case "escolher":
      return { ok: "aviso", detalhe: "Você participa de mais de uma família. Escolha abaixo qual deseja usar." };
    case "nenhuma":
      return { ok: "aviso", detalhe: "Sua conta não tem vínculo ativo com nenhuma família." };
    default:
      return { ok: false, detalhe: c.error.kind === "unauthorized" ? "A API recusou a sessão. Entre novamente." : "Não foi possível consultar suas famílias agora." };
  }
}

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
  const familia = auth.status === "ok" && spring.status === "ok" ? await resolveFamilyContext(auth.accessToken) : null;
  const familias = familia && (familia.status === "selecionada" || familia.status === "escolher") ? familia.familias : [];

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
    { rotulo: "Família", ...textoFamilia(familia) },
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
      {familias.length > 1 ? (
        <section aria-labelledby="secao-familia" className="grid gap-2" id="familia">
          <h3 id="secao-familia" className="text-sm font-semibold">
            Trocar de família
          </h3>
          <p className="text-xs text-muted-foreground">
            Só aparecem as famílias com vínculo ativo devolvidas pela API. Ao trocar, você volta ao painel com os dados da
            família escolhida.
          </p>
          <FamiliaSeletor
            familias={familias.map((f) => ({ familiaId: f.familiaId, nome: f.nome, papel: rotuloPapel(f.papel) }))}
            atual={familia?.status === "selecionada" ? familia.familia.familiaId : null}
          />
        </section>
      ) : null}
    </div>
  );
}
