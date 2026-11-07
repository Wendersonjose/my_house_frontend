import type { LucideIcon } from "lucide-react";

import { MODULOS, statusDoModulo, type StatusRecurso } from "@/features/modulos/catalogo";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  description: string;
  status: StatusRecurso;
};

/** Navegação derivada do catálogo de módulos: a situação exibida vem da auditoria de contratos. */
export const NAV_ITEMS: NavItem[] = MODULOS.map((m) => ({
  href: m.href,
  label: m.titulo,
  icon: m.icon,
  description: m.descricao,
  status: statusDoModulo(m),
}));
