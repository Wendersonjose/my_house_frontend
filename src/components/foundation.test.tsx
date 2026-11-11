import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiErrorState } from "@/components/feedback/api-error-state";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { Notice } from "@/components/feedback/notice";
import { FormField, fieldA11y } from "@/components/forms/form-field";
import { NavLinks } from "@/components/layout/nav-links";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { FamilyUnavailableState } from "@/features/familia/components/family-unavailable";
import { MODULOS } from "@/features/modulos/catalogo";
import { RecursosModulo } from "@/features/modulos/components/recursos-modulo";

const pathname = vi.hoisted(() => ({ value: "/painel" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

describe("navegação", () => {
  it("lista os módulos, marca a página atual e informa a situação", () => {
    pathname.value = "/financas";
    render(<NavLinks />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/painel",
      "/imoveis",
      "/financas",
      "/pagamentos",
      "/documentos",
      "/configuracoes",
    ]);
    expect(screen.getByRole("link", { current: "page" })).toHaveAttribute("href", "/financas");
    expect(screen.getByRole("link", { name: /^Finanças$/ })).toBeInTheDocument();
    // Todos os módulos têm recursos entregues: nenhum aparece como "Em breve".
    expect(screen.getByRole("link", { name: /^Imóveis$/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Em breve/ })).toBeNull();
    expect(screen.getByRole("link", { name: /^Painel$/ })).toBeInTheDocument();
  });

  it("marca subrotas como ativas", () => {
    pathname.value = "/financas/categorias";
    render(<NavLinks />);
    expect(screen.getByRole("link", { current: "page" })).toHaveAttribute("href", "/financas");
  });
});

describe("PageHeader", () => {
  it("renderiza um único h1 com descrição", () => {
    render(<PageHeader title="Finanças" description="Lançamentos da família" />);
    expect(screen.getByRole("heading", { level: 1, name: "Finanças" })).toBeInTheDocument();
    expect(screen.getByText("Lançamentos da família")).toBeInTheDocument();
  });
});

describe("RecursosModulo", () => {
  it.each(MODULOS.map((m) => [m.id, m] as const))("%s: lista recursos sem botões de ação simulada", (_id, modulo) => {
    render(<RecursosModulo modulo={modulo} />);
    const lista = screen.getByRole("list");
    expect(within(lista).getAllByRole("listitem")).toHaveLength(modulo.recursos.length);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("explica o motivo de recursos bloqueados", () => {
    const documentos = MODULOS.find((m) => m.id === "documentos")!;
    render(<RecursosModulo modulo={documentos} />);
    const envio = screen.getByText(/Envio de arquivos entre 4 MB e 10 MB/).closest("li")!;
    expect(envio).toHaveTextContent("Bloqueado");
    expect(envio).toHaveTextContent(/4,5 MB/);
  });
});

describe("FamilyUnavailableState", () => {
  it("não mostra dica de configuração fora do desenvolvimento", () => {
    render(<FamilyUnavailableState motivo="descoberta-pendente" showDevHint={false} />);
    expect(screen.getByRole("status")).toHaveTextContent("Família ainda não identificada");
    expect(screen.queryByText(/APP_DEV_FAMILY_ID/)).toBeNull();
  });

  it("mostra a dica apenas em desenvolvimento", () => {
    render(<FamilyUnavailableState motivo="descoberta-pendente" showDevHint />);
    expect(screen.getByText(/APP_DEV_FAMILY_ID/)).toBeInTheDocument();
  });
});

describe("ApiErrorState", () => {
  const base = { status: null, message: null, fieldErrors: [] };

  it("usa o nome do recurso em 404 e trata 409 e 413", () => {
    const { unmount } = render(<ApiErrorState error={{ ...base, kind: "not_found", status: 404 }} retryHref="/x" recurso="as categorias" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Não encontramos as categorias");
    unmount();
    const r2 = render(<ApiErrorState error={{ ...base, kind: "conflict", status: 409, message: "Registro duplicado" }} retryHref="/x" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Registro duplicado");
    r2.unmount();
    render(<ApiErrorState error={{ ...base, kind: "payload_too_large", status: 413 }} retryHref="/x" />);
    expect(screen.getByRole("alert")).toHaveTextContent("grande demais");
  });

  it("lista erros por campo", () => {
    render(
      <ApiErrorState
        error={{ ...base, kind: "validation", status: 400, message: "Dados inválidos", fieldErrors: [{ campo: "nome", mensagem: "obrigatório" }] }}
        retryHref="/x"
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("nome: obrigatório");
  });
});

describe("ConfirmDialog", () => {
  function setup(onConfirm = vi.fn()) {
    render(
      <ConfirmDialog
        trigger={<Button variant="destructive">Desativar</Button>}
        title="Desativar categoria?"
        description="A categoria deixa de aparecer nos novos lançamentos."
        confirmLabel="Desativar categoria"
        onConfirm={onConfirm}
      />,
    );
    return onConfirm;
  }

  it("não executa a ação sem confirmação", async () => {
    const user = userEvent.setup();
    const onConfirm = setup();
    await user.click(screen.getByRole("button", { name: "Desativar" }));
    expect(screen.getByRole("alertdialog", { name: "Desativar categoria?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("fecha com Esc sem executar", async () => {
    const user = userEvent.setup();
    const onConfirm = setup();
    await user.click(screen.getByRole("button", { name: "Desativar" }));
    await user.keyboard("{Escape}");
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("executa e fecha após confirmar", async () => {
    const user = userEvent.setup();
    const onConfirm = setup(vi.fn(async () => {}));
    await user.click(screen.getByRole("button", { name: "Desativar" }));
    await user.click(screen.getByRole("button", { name: "Desativar categoria" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("button", { name: "Desativar" })).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("FormField", () => {
  it("liga rótulo, dica e erro ao controle", () => {
    render(
      <FormField id="nome" label="Nome" hint="Até 100 caracteres" error="Informe o nome" required>
        <input {...fieldA11y("nome", { hint: "Até 100 caracteres", error: "Informe o nome" })} />
      </FormField>,
    );
    const campo = screen.getByLabelText(/Nome/);
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(campo).toHaveAccessibleDescription("Até 100 caracteres Informe o nome");
    expect(screen.getByText("(obrigatório)")).toBeInTheDocument();
  });

  it("não marca erro quando não há", () => {
    expect(fieldA11y("x", {})).toEqual({ id: "x", "aria-invalid": undefined, "aria-describedby": undefined });
  });
});

describe("Notice", () => {
  it("usa status para sucesso e alert para erro", () => {
    const { unmount } = render(<Notice tone="success">Categoria criada.</Notice>);
    expect(screen.getByRole("status")).toHaveTextContent("Categoria criada.");
    unmount();
    render(<Notice tone="error">Falhou.</Notice>);
    expect(screen.getByRole("alert")).toHaveTextContent("Falhou.");
  });
});
