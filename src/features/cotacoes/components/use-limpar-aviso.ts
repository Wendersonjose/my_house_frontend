"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

/**
 * Depois de uma nova operação na mesma tela, remove da URL o `?aviso=` de
 * uma operação anterior, para que um sucesso antigo não apareça junto do
 * resultado novo. Só a URL muda; o estado dos componentes é mantido.
 */
export function useLimparAviso() {
  const router = useRouter();
  return useCallback(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("aviso")) return;
    url.searchParams.delete("aviso");
    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  }, [router]);
}
