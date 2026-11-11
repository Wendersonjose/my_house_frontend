"use client";

import { useCallback, useRef } from "react";

/**
 * Trava síncrona contra envio duplicado. O `pending` de `useTransition` só
 * desabilita o botão depois de uma renderização; entre o primeiro clique e
 * essa renderização, um segundo clique ainda dispararia outra requisição
 * (ex.: dois lançamentos iguais). A trava vale até a ação terminar.
 */
export function useSubmitLock() {
  const locked = useRef(false);
  return useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (locked.current) return undefined;
    locked.current = true;
    try {
      return await fn();
    } finally {
      locked.current = false;
    }
  }, []);
}
