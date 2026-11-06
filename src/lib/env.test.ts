import { describe, expect, it } from "vitest";

import { getFamilyConfig, getSpringConfig } from "./env";

const ID = "11111111-1111-4111-8111-111111111111";

describe("getFamilyConfig", () => {
  it("aceita APP_DEV_FAMILY_ID em desenvolvimento", () => {
    expect(getFamilyConfig({ NODE_ENV: "development", APP_DEV_FAMILY_ID: ID })).toEqual({ status: "ok", familiaId: ID });
  });

  it("aceita em ambiente explicitamente isolado", () => {
    expect(
      getFamilyConfig({ NODE_ENV: "production", APP_ISOLATED_ENVIRONMENT: "true", APP_DEV_FAMILY_ID: ID }).status,
    ).toBe("ok");
  });

  it("bloqueia em produção sem marcação de isolamento", () => {
    expect(getFamilyConfig({ NODE_ENV: "production", APP_DEV_FAMILY_ID: ID }).status).toBe("blocked-environment");
  });

  it("informa ausência e formato inválido", () => {
    expect(getFamilyConfig({ NODE_ENV: "development" }).status).toBe("missing");
    expect(getFamilyConfig({ NODE_ENV: "development", APP_DEV_FAMILY_ID: "123" }).status).toBe("invalid");
  });
});

describe("getSpringConfig", () => {
  it("normaliza a base com barra final", () => {
    const config = getSpringConfig("http://localhost:8080");
    expect(config.status === "ok" && config.baseUrl.href).toBe("http://localhost:8080/");
  });

  it("rejeita ausência, protocolos e credenciais embutidas", () => {
    expect(getSpringConfig(undefined).status).toBe("missing");
    expect(getSpringConfig("ftp://x").status).toBe("invalid");
    expect(getSpringConfig("http://user:pass@localhost:8080").status).toBe("invalid");
    expect(getSpringConfig("nao-e-url").status).toBe("invalid");
  });
});
