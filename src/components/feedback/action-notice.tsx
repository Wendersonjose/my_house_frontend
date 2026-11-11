"use client";

import { SessionExpiredAction } from "@/features/auth/components/session-expired-action";
import type { ActionResult } from "@/lib/actions/result";

import { Notice } from "./notice";

/**
 * Feedback após uma Server Action: sucesso (role=status) ou erro
 * (role=alert). Em 401 oferece novo login; em 403 apenas informa a falta
 * de acesso, sem encerrar a sessão.
 */
export function ActionNotice({
  result,
  returnTo,
  className,
}: {
  result: ActionResult | null;
  returnTo: string;
  className?: string;
}) {
  if (!result) return null;
  if (result.ok) {
    return (
      <Notice tone="success" className={className}>
        {result.message}
      </Notice>
    );
  }
  return (
    <Notice tone="error" className={className}>
      <div className="grid gap-2">
        <p>{result.message}</p>
        {result.kind === "unauthorized" ? <SessionExpiredAction returnTo={returnTo} /> : null}
      </div>
    </Notice>
  );
}
