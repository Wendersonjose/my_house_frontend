import { describe, expect, it } from "vitest";

import { DEFAULT_AFTER_LOGIN, safeRedirectPath } from "./redirect";

describe("safeRedirectPath", () => {
  it("aceita caminhos internos com query", () => {
    expect(safeRedirectPath("/painel?competencia=2026-10")).toBe("/painel?competencia=2026-10");
  });

  it.each([
    "https://malicioso.example/painel",
    "//malicioso.example",
    "/\\malicioso.example",
    "/painel\\..\\x",
    "javascript:alert(1)",
    "painel",
    "/login",
    "/login?next=/painel",
    "/_next/static/x.js",
    "/api/qualquer",
    "/pa\u0000inel",
    "",
    undefined,
    null,
    42,
  ])("rejeita %s", (value) => {
    expect(safeRedirectPath(value)).toBe(DEFAULT_AFTER_LOGIN);
  });
});
