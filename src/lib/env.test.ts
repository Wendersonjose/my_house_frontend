import { describe, expect, it } from "vitest";

import { getSpringConfig } from "./env";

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
