import { Brand } from "./brand";
import { NavLinksComSuspense } from "./nav-links";

export function Sidebar() {
  return (
    <aside
      data-slot="sidebar"
      className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-4 md:flex"
    >
      <div className="px-2 pb-6">
        <Brand />
      </div>
      <nav aria-label="Navegação principal">
        <NavLinksComSuspense />
      </nav>
      <p className="mt-auto px-3 text-xs leading-relaxed text-muted-foreground">
        Módulos marcados como &quot;Em breve&quot; ou &quot;Bloqueado&quot; mostram o que já existe na API e o que ainda falta.
      </p>
    </aside>
  );
}
