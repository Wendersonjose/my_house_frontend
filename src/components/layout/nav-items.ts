import { LayoutDashboard, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; description: string };

/** Somente rotas já entregues. Novos módulos entram quando o contrato for validado. */
export const NAV_ITEMS: NavItem[] = [
  {
    href: "/painel",
    label: "Painel",
    icon: LayoutDashboard,
    description: "Resumo mensal por competência",
  },
];
