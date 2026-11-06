import { LogIn } from "lucide-react";

import { Button } from "@/components/ui/button";
import { sair } from "@/features/auth/actions";

/** Encerra a sessão local e volta ao login preservando o retorno interno. */
export function SessionExpiredAction({ returnTo }: { returnTo: string }) {
  return (
    <form action={sair}>
      <input type="hidden" name="motivo" value="sessao-expirada" />
      <input type="hidden" name="next" value={returnTo} />
      <Button type="submit" size="sm">
        <LogIn aria-hidden="true" />
        Entrar novamente
      </Button>
    </form>
  );
}
