import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "./theme-provider";
import { ThemeSelector } from "./theme-selector";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      onchange: null,
      dispatchEvent: vi.fn(),
    })),
  );
});

function renderSelector() {
  return render(
    <ThemeProvider>
      <ThemeSelector />
    </ThemeProvider>,
  );
}

describe("ThemeSelector", () => {
  it("começa em Sistema e persiste a escolha", async () => {
    const user = userEvent.setup();
    renderSelector();
    expect(screen.getByRole("radio", { name: /Sistema/ })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: /Escuro/ }));
    expect(screen.getByRole("radio", { name: /Escuro/ })).toBeChecked();
    await waitFor(() => expect(localStorage.getItem("minha-casa-tema")).toBe("dark"));
    expect(document.documentElement).toHaveClass("dark");
  });

  it("permite trocar o tema pelas setas do teclado", async () => {
    const user = userEvent.setup();
    renderSelector();
    await user.click(screen.getByRole("radio", { name: /Claro/ }));
    // Mantém a tecla pressionada até o foco mudar (o Radix move o foco num setTimeout).
    await user.keyboard("{ArrowRight>}");
    await waitFor(() => expect(screen.getByRole("radio", { name: /Escuro/ })).toHaveFocus());
    await user.keyboard("{/ArrowRight}");
    expect(screen.getByRole("radio", { name: /Escuro/ })).toBeChecked();
    await waitFor(() => expect(localStorage.getItem("minha-casa-tema")).toBe("dark"));
  });
});
