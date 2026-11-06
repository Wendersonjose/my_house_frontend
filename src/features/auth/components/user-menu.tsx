import { LogOut, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { sair } from "@/features/auth/actions";
import { getAuthState } from "@/lib/auth/session";

/** Mostra o e-mail do usuário autenticado (validado com getClaims) e o botão de sair. */
export async function UserMenu() {
  const auth = await getAuthState();
  if (auth.status !== "authenticated") return null;

  return (
    <div className="flex items-center gap-1">
      <span className="hidden max-w-[16rem] items-center gap-2 truncate px-2 text-sm text-muted-foreground sm:flex">
        <UserRound className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate" title={auth.user.email ?? undefined}>
          {auth.user.email ?? "Usuário autenticado"}
        </span>
      </span>
      <form action={sair}>
        <Button type="submit" variant="ghost" size="sm" className="h-9">
          <LogOut aria-hidden="true" />
          Sair
        </Button>
      </form>
    </div>
  );
}
