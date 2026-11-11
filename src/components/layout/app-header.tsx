import { Suspense } from "react";

import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { UserMenu } from "@/features/auth/components/user-menu";
import { FamiliaAtual } from "@/features/familia/components/familia-atual";

import { Brand } from "./brand";
import { MobileNav } from "./mobile-nav";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:px-6">
      <MobileNav />
      <div className="md:hidden">
        <Brand />
      </div>
      <div className="ml-auto flex min-w-0 items-center gap-1">
        <Suspense fallback={null}>
          <FamiliaAtual />
        </Suspense>
        <ThemeToggle />
        <Suspense fallback={<Skeleton className="h-9 w-24 rounded-lg" aria-label="Carregando usuário" />}>
          <UserMenu />
        </Suspense>
      </div>
    </header>
  );
}
