import Link from "next/link";
import { House } from "lucide-react";

export function Brand() {
  return (
    <Link
      href="/painel"
      className="flex items-center gap-2 rounded-md font-semibold tracking-tight text-foreground"
    >
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <House className="size-4" aria-hidden="true" />
      </span>
      <span>Minha Casa</span>
    </Link>
  );
}
