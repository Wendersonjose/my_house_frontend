"use client";

import { useActionState } from "react";
import { AlertCircle, Loader2, LogIn } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { entrar } from "@/features/auth/actions";
import { initialLoginState } from "@/features/auth/types";

import { PasswordInput } from "./password-input";

export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(entrar, initialLoginState);
  const emailError = state.fieldErrors.email;
  const senhaError = state.fieldErrors.senha;

  return (
    <form action={formAction} noValidate className="grid gap-5" aria-describedby="login-status">
      <input type="hidden" name="next" value={next} />

      <div id="login-status" aria-live="polite">
        {state.message ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="email">E-mail</Label>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoFocus
          required
          defaultValue={state.email}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? "email-erro" : undefined}
          className="h-10"
        />
        {emailError ? (
          <p id="email-erro" className="text-sm text-destructive">
            {emailError}
          </p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="senha">Senha</Label>
        <PasswordInput
          id="senha"
          name="senha"
          autoComplete="current-password"
          required
          aria-invalid={senhaError ? true : undefined}
          aria-describedby={senhaError ? "senha-erro" : undefined}
          className="h-10"
        />
        {senhaError ? (
          <p id="senha-erro" className="text-sm text-destructive">
            {senhaError}
          </p>
        ) : null}
      </div>

      <Button type="submit" size="lg" className="h-10 w-full" disabled={pending}>
        {pending ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            Entrando…
          </>
        ) : (
          <>
            <LogIn aria-hidden="true" />
            Entrar
          </>
        )}
      </Button>
    </form>
  );
}
