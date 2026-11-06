"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Tema claro, escuro ou do sistema. A preferência é persistida pelo
 * next-themes no localStorage (chave "minha-casa-tema"); nenhum dado
 * sensível é armazenado ali.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey="minha-casa-tema"
      disableTransitionOnChange={false}
    >
      {children}
    </NextThemesProvider>
  );
}
