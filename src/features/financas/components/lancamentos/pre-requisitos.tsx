import Link from "next/link";
import { ListChecks } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { Button } from "@/components/ui/button";

/** Exibido quando faltam contas ou categorias ativas para registrar um lançamento. */
export function PreRequisitosLancamento({ semContas, semCategorias }: { semContas: boolean; semCategorias: boolean }) {
  return (
    <StatusPanel
      icon={ListChecks}
      title="Antes de registrar lançamentos"
      tone="info"
      role="status"
      actions={
        <>
          {semContas ? (
            <Button asChild size="sm">
              <Link href="/financas/contas">Cadastrar conta</Link>
            </Button>
          ) : null}
          {semCategorias ? (
            <Button asChild size="sm" variant={semContas ? "outline" : "default"}>
              <Link href="/financas/categorias">Cadastrar categoria</Link>
            </Button>
          ) : null}
        </>
      }
    >
      <p>
        Todo lançamento precisa de uma conta ativa e de uma categoria ativa do mesmo tipo.
        {semContas ? " Ainda não há contas ativas." : ""}
        {semCategorias ? " Ainda não há categorias ativas." : ""}
      </p>
    </StatusPanel>
  );
}
