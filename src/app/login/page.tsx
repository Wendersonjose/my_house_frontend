import type { Metadata } from "next";
import { Suspense } from "react";
import { House, KeyRound, Settings2 } from "lucide-react";

import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginForm } from "@/features/auth/components/login-form";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { getSupabaseConfig } from "@/lib/env";

export const metadata: Metadata = { title: "Entrar" };

async function LoginContent({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = safeRedirectPath(typeof params.next === "string" ? params.next : undefined);
  const sessaoExpirada = params.motivo === "sessao-expirada";
  const configured = getSupabaseConfig() !== null;

  return (
    <div className="grid gap-5">
      {sessaoExpirada ? (
        <Alert>
          <KeyRound aria-hidden="true" />
          <AlertTitle>Sua sessão expirou</AlertTitle>
          <AlertDescription>Entre novamente para continuar de onde parou.</AlertDescription>
        </Alert>
      ) : null}
      {configured ? (
        <LoginForm next={next} />
      ) : (
        <Alert>
          <Settings2 aria-hidden="true" />
          <AlertTitle>Autenticação não configurada</AlertTitle>
          <AlertDescription>
            Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY para habilitar o login.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-muted/40 px-4 py-10">
      <div className="absolute right-3 top-3">
        <ThemeToggle />
      </div>
      <main className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <House className="size-5" aria-hidden="true" />
          </span>
          <div className="grid gap-1">
            <h1 className="text-xl font-semibold tracking-tight">Entrar no Minha Casa</h1>
            <p className="text-sm text-muted-foreground">Acesso restrito a contas já cadastradas.</p>
          </div>
        </div>
        <div data-slot="card" className="rounded-xl border bg-card p-5 shadow-sm sm:p-6">
          <Suspense
            fallback={
              <div className="grid gap-4" aria-busy="true">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            }
          >
            <LoginContent searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Não há cadastro público. Peça acesso a quem administra a conta da família.
        </p>
      </main>
    </div>
  );
}
