import { Laptop, Moon, Sun } from "lucide-react";

export const THEME_OPTIONS = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "system", label: "Sistema", icon: Laptop },
] as const;

export type ThemeValue = (typeof THEME_OPTIONS)[number]["value"];
