"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ROTULO_STATUS } from "@/features/modulos/catalogo";
import { cn } from "@/lib/utils";

import { NAV_ITEMS } from "./nav-items";

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="grid gap-1">
      {NAV_ITEMS.map(({ href, label, icon: Icon, status }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
              {status !== "disponivel" ? (
                <span
                  className={cn(
                    "ml-auto rounded-full border px-1.5 py-px text-[0.65rem] font-medium leading-4",
                    status === "bloqueado" ? "border-warning/40 text-warning" : "border-border text-muted-foreground",
                  )}
                >
                  <span className="sr-only">: </span>
                  {status === "bloqueado" ? ROTULO_STATUS.bloqueado : "Em breve"}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
