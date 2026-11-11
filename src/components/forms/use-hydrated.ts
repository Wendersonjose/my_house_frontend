"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * `true` somente depois da hidratação. Formulários controlados pelo React
 * Hook Form usam isto para manter o envio desabilitado até o `onSubmit`
 * existir: sem isso, um envio antes da hidratação faria um GET nativo e
 * colocaria os valores digitados na URL.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
