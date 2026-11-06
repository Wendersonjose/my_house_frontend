"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { THEME_OPTIONS } from "./theme-options";

const subscribe = () => () => {};

/** Seletor de tema em grupo de rádio (setas do teclado alternam a opção). */
export function ThemeSelector() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const atual = mounted ? (theme ?? "system") : "system";

  return (
    <RadioGroup
      value={atual}
      onValueChange={setTheme}
      aria-label="Tema da interface"
      className="grid gap-2 sm:grid-cols-3"
    >
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
        <Label
          key={value}
          htmlFor={`tema-${value}`}
          className="flex cursor-pointer items-center gap-3 rounded-lg border bg-background px-3 py-2.5 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
        >
          <RadioGroupItem id={`tema-${value}`} value={value} />
          <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
          {label}
        </Label>
      ))}
    </RadioGroup>
  );
}
