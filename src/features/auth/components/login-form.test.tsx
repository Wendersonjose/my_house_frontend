import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { initialLoginState } from "@/features/auth/types";

const entrar = vi.hoisted(() => vi.fn(async () => initialLoginState));
vi.mock("@/features/auth/actions", () => ({ entrar }));

import { LoginForm } from "./login-form";
import { PasswordInput } from "./password-input";

const SENHA_FICTICIA = "senha-ficticia-123";

describe("PasswordInput", () => {
  it("começa com a senha oculta", () => {
    render(<PasswordInput id="senha" aria-label="Senha" />);
    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Mostrar senha" })).toHaveAttribute("type", "button");
  });

  it("mostra e oculta a senha preservando o texto digitado", async () => {
    const user = userEvent.setup();
    render(<PasswordInput id="senha" aria-label="Senha" />);
    const campo = screen.getByLabelText("Senha");

    await user.type(campo, SENHA_FICTICIA);
    await user.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(campo).toHaveAttribute("type", "text");
    expect(campo).toHaveValue(SENHA_FICTICIA);

    await user.click(screen.getByRole("button", { name: "Ocultar senha" }));
    expect(campo).toHaveAttribute("type", "password");
    expect(campo).toHaveValue(SENHA_FICTICIA);
  });

  it("alterna pelo teclado (Tab + Enter/Espaço)", async () => {
    const user = userEvent.setup();
    render(<PasswordInput id="senha" aria-label="Senha" />);

    await user.tab();
    expect(screen.getByLabelText("Senha")).toHaveFocus();
    await user.tab();
    const botao = screen.getByRole("button", { name: "Mostrar senha" });
    expect(botao).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "text");
    await user.keyboard(" ");
    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "password");
  });

  it("não submete o formulário ao alternar", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <PasswordInput id="senha" aria-label="Senha" />
      </form>,
    );
    await user.click(screen.getByRole("button", { name: "Mostrar senha" }));
    await user.click(screen.getByRole("button", { name: "Ocultar senha" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("LoginForm", () => {
  it("usa o campo de senha com alternância sem acionar o login", async () => {
    const user = userEvent.setup();
    render(<LoginForm next="/painel" />);
    const campo = screen.getByLabelText("Senha");
    expect(campo).toHaveAttribute("type", "password");
    expect(campo).toHaveAttribute("name", "senha");
    expect(campo).toHaveAttribute("autocomplete", "current-password");

    await user.type(campo, SENHA_FICTICIA);
    await user.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(campo).toHaveAttribute("type", "text");
    expect(campo).toHaveValue(SENHA_FICTICIA);
    expect(entrar).not.toHaveBeenCalled();
  });
});
