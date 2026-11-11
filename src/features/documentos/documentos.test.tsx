import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FAMILIA_FICTICIA, LANC_PREVISTO, USUARIO_ATUAL } from "@/test/fixtures/financas";
import { parseJsonPreservingNumbers } from "@/lib/api/json";

/**
 * Testes SIMULADOS de documentos: `fetch` e o acesso são dublês; arquivos
 * são gerados em memória. Nenhuma requisição sai para o Spring real.
 */

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  refresh: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
}));
vi.mock("@/features/familia/access", () => ({ resolveFamilyAccess: mocks.access }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { GET } from "@/app/(app)/documentos/[id]/arquivo/route";

import { atualizarDocumentoAction, enviarDocumentoAction, excluirDocumentoAction } from "./actions";
import { DocumentoEnvioForm } from "./components/documento-envio-form";
import { disposicaoSegura, falhaDownload, tipoPermitido } from "./download";
import { parseDocumentos } from "./parse";
import { documentoEnvioSchema, validarArquivo } from "./schemas";
import { LIMITE_ENVIO_BYTES } from "./types";

const DOC = "f0000000-0000-4000-8000-000000000001";
const docJson = (familia = FAMILIA_FICTICIA) =>
  `{"id":"${DOC}","familiaId":"${familia}","autorUsuarioId":"${USUARIO_ATUAL}","imovelId":7,"lancamentoId":null,"tipoDocumento":"CONTRATO","descricao":"Contrato fictício","nomeOriginal":"contrato-ficticio.pdf","mimeType":"application/pdf","tamanhoBytes":2048,"criadoEm":"2026-11-01T10:00:00Z"}`;

type Call = { url: string; method: string; body: unknown };
let calls: Call[] = [];
function respond(...responses: Response[]) {
  const queue = [...responses];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL, init: RequestInit) => {
      calls.push({ url: url.toString(), method: String(init.method), body: init.body });
      const next = queue.shift();
      if (!next) throw new Error("fetch inesperado");
      return next;
    }),
  );
}
const ok = (b: string, status = 200) => new Response(b, { status, headers: { "Content-Type": "application/json" } });
const pdf = (bytes = 10) => new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, ...new Array(Math.max(0, bytes - 5)).fill(0)])], "contrato.pdf", { type: "application/pdf" });

function formData(extra: Record<string, string | File> = {}) {
  const fd = new FormData();
  const base = { tipoDocumento: "CONTRATO", descricao: "Contrato fictício", vinculo: "imovel", imovelId: "7", lancamentoId: "", arquivo: pdf() };
  for (const [k, v] of Object.entries({ ...base, ...extra })) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  calls = [];
  vi.stubEnv("SPRING_API_BASE_URL", "http://localhost:8080");
  mocks.access.mockResolvedValue({ ok: true, user: { id: USUARIO_ATUAL, email: null }, accessToken: "token-ficticio", familiaId: FAMILIA_FICTICIA });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("contrato de documentos", () => {
  it("lê o DTO e recusa documento de outra família", () => {
    expect(parseDocumentos(parseJsonPreservingNumbers(`[${docJson()}]`), FAMILIA_FICTICIA)![0]).toMatchObject({ imovelId: 7, tamanhoBytes: 2048 });
    expect(parseDocumentos(parseJsonPreservingNumbers(`[${docJson("b0000000-0000-4000-8000-000000000999")}]`), FAMILIA_FICTICIA)).toBeNull();
  });

  it("exige exatamente um vínculo válido", () => {
    const base = { tipoDocumento: "CONTRATO", descricao: "x", imovelId: "", lancamentoId: "" };
    expect(documentoEnvioSchema.safeParse({ ...base, vinculo: "imovel" }).success).toBe(false);
    expect(documentoEnvioSchema.safeParse({ ...base, vinculo: "lancamento", lancamentoId: "nao-uuid" }).success).toBe(false);
    const r = documentoEnvioSchema.parse({ ...base, vinculo: "lancamento", lancamentoId: LANC_PREVISTO.toUpperCase(), imovelId: "7" });
    expect(r.vinculo).toEqual({ lancamentoId: LANC_PREVISTO });
    expect(documentoEnvioSchema.safeParse({ ...base, vinculo: "imovel", imovelId: "7", tipoDocumento: "contrato" }).success).toBe(false);
  });

  it("valida formato e tamanho do arquivo antes do envio", () => {
    expect(validarArquivo(null)).toMatch(/Escolha/);
    expect(validarArquivo({ name: "a.exe", size: 10, type: "application/x-msdownload" })).toMatch(/Formato/);
    expect(validarArquivo({ name: "a.pdf", size: LIMITE_ENVIO_BYTES + 1, type: "application/pdf" })).toMatch(/limite/);
    expect(validarArquivo({ name: "a.pdf", size: LIMITE_ENVIO_BYTES, type: "application/pdf" })).toBeNull();
  });
});

describe("Server Actions de documentos", () => {
  it("envia multipart com tipo, descrição e vínculo na query e abre o detalhe", async () => {
    respond(ok(docJson(), 201));
    await expect(enviarDocumentoAction(formData())).rejects.toMatchObject({ url: `/documentos/${DOC}?aviso=documento-enviado` });
    const url = new URL(calls[0].url);
    expect(url.pathname).toBe(`/familias/${FAMILIA_FICTICIA}/documentos`);
    expect(Object.fromEntries(url.searchParams)).toEqual({ tipoDocumento: "CONTRATO", descricao: "Contrato fictício", imovelId: "7" });
    expect(calls[0].body).toBeInstanceOf(FormData);
    expect((calls[0].body as FormData).get("arquivo")).toBeInstanceOf(File);
  });

  it("recusa no servidor arquivo grande ou de formato inválido sem chamar a API", async () => {
    respond();
    const grande = new File([new Uint8Array(LIMITE_ENVIO_BYTES + 1)], "grande.pdf", { type: "application/pdf" });
    expect(await enviarDocumentoAction(formData({ arquivo: grande }))).toMatchObject({ ok: false, fieldErrors: { arquivo: expect.any(String) } });
    const exe = new File(["MZ"], "x.exe", { type: "application/x-msdownload" });
    expect(await enviarDocumentoAction(formData({ arquivo: exe }))).toMatchObject({ ok: false, kind: "invalid_input" });
    expect(calls).toHaveLength(0);
  });

  it("404 da API (vínculo de outra família) e 400 não viram sucesso", async () => {
    respond(new Response(null, { status: 404 }), new Response(null, { status: 400 }));
    expect(await enviarDocumentoAction(formData())).toMatchObject({ kind: "not_found", message: expect.stringContaining("não pertence") });
    expect(await enviarDocumentoAction(formData())).toMatchObject({ kind: "validation" });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("edita só tipo e descrição com PUT e exclui com DELETE", async () => {
    respond(ok(docJson()), new Response(null, { status: 204 }));
    expect(await atualizarDocumentoAction(DOC, { tipoDocumento: "ESCRITURA", descricao: " Nova " })).toMatchObject({ ok: true });
    expect(calls[0]).toMatchObject({ method: "PUT" });
    expect(JSON.parse(calls[0].body as string)).toEqual({ tipoDocumento: "ESCRITURA", descricao: "Nova" });
    await expect(excluirDocumentoAction(DOC)).rejects.toMatchObject({ url: "/documentos?aviso=documento-excluido" });
    expect(calls[1]).toMatchObject({ method: "DELETE", url: `http://localhost:8080/familias/${FAMILIA_FICTICIA}/documentos/${DOC}` });
  });

  it("identificador adulterado não chega à API", async () => {
    respond();
    expect(await excluirDocumentoAction("../../imoveis/7")).toMatchObject({ ok: false, kind: "unavailable" });
    expect(await atualizarDocumentoAction("x", { tipoDocumento: "OUTRO", descricao: "a" })).toMatchObject({ ok: false });
    expect(calls).toHaveLength(0);
  });
});

describe("download autenticado", () => {
  const chamar = (id = DOC) => GET(new Request(`http://localhost/documentos/${id}/arquivo`), { params: Promise.resolve({ id }) });

  it("repassa o arquivo como anexo, sem cache e sem expor o token", async () => {
    respond(new Response("%PDF-1.4", { status: 200, headers: { "Content-Type": "application/pdf", "Content-Disposition": "attachment; filename*=UTF-8''contrato.pdf", "Content-Length": "8" } }));
    const r = await chamar();
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("application/pdf");
    expect(r.headers.get("Content-Disposition")).toMatch(/^attachment/);
    expect(r.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await r.text()).toBe("%PDF-1.4");
    expect(calls[0].url).toBe(`http://localhost:8080/familias/${FAMILIA_FICTICIA}/documentos/${DOC}/download`);
  });

  it("bloqueia formato inesperado e converte 403/404 em aviso no detalhe", async () => {
    respond(new Response("<html>", { status: 200, headers: { "Content-Type": "text/html" } }), new Response(null, { status: 403 }), new Response(null, { status: 404 }));
    await expect(chamar()).rejects.toMatchObject({ url: `/documentos/${DOC}?falha=formato` });
    await expect(chamar()).rejects.toMatchObject({ url: `/documentos/${DOC}?falha=acesso` });
    await expect(chamar()).rejects.toMatchObject({ url: `/documentos/${DOC}?falha=nao-encontrado` });
  });

  it("regras auxiliares", async () => {
    expect((await chamar("nao-uuid")).status).toBe(404);
    expect(tipoPermitido("image/png; charset=binary")).toBe("image/png");
    expect(tipoPermitido("image/svg+xml")).toBeNull();
    expect(disposicaoSegura('inline; filename="x.pdf"', DOC)).toBe(`attachment; filename="documento-${DOC}"`);
    expect(falhaDownload("<script>")).toBeNull();
  });
});

describe("formulário de envio", () => {
  it("valida no navegador e não envia sem arquivo", async () => {
    const user = userEvent.setup();
    const enviar = vi.fn();
    render(<DocumentoEnvioForm imoveis={[{ id: 7, rotulo: "Casa fictícia" }]} lancamentos={[]} enviar={enviar} />);
    await user.click(screen.getByRole("button", { name: "Enviar documento" }));
    expect(await screen.findByText("Escolha um arquivo.")).toBeInTheDocument();
    expect(screen.getByText("Escolha o tipo do documento.")).toBeInTheDocument();
    expect(enviar).not.toHaveBeenCalled();
  });
});
