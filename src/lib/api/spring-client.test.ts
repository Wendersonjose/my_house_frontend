import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fetchResumoCompetencias } from "@/features/resumo/api";
import { FAMILIA_FICTICIA, OUTRA_FAMILIA, RESUMO_JSON } from "@/test/fixtures/resumo";

import { DecimalLiteral, parseJsonPreservingNumbers } from "./json";
import { apiPath, resolveSpringUrl, springRequest } from "./spring-client";

const TOKEN = "token-ficticio-de-teste";

function mockFetch(response: Response | Error) {
  const fn = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const json = (body: string, status = 200, contentType = "application/json") =>
  new Response(body, { status, headers: { "Content-Type": contentType } });

beforeEach(() => {
  vi.stubEnv("SPRING_API_BASE_URL", "http://localhost:8080");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("parseJsonPreservingNumbers", () => {
  it("preserva o texto exato dos números", () => {
    const value = parseJsonPreservingNumbers('{"a":0.10,"b":12345678901234567.89}') as Record<string, DecimalLiteral>;
    expect(value.a.source).toBe("0.10");
    expect(value.b.source).toBe("12345678901234567.89");
  });
});

describe("springRequest", () => {
  it("envia somente Authorization ao host configurado, sem cookies e com no-store", async () => {
    const fetchMock = mockFetch(json("[]"));
    await springRequest({ method: "GET", path: apiPath`/familias/${FAMILIA_FICTICIA}/financas/resumo`, accessToken: TOKEN });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.href).toBe(`http://localhost:8080/familias/${FAMILIA_FICTICIA}/financas/resumo`);
    const headers = new Headers(init.headers);
    expect(headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    expect(headers.get("Cookie")).toBeNull();
    expect(init.cache).toBe("no-store");
    expect(init.redirect).toBe("manual");
    expect(init.credentials).toBe("omit");
  });

  it("codifica segmentos e impede sair da base", () => {
    expect(apiPath`/familias/${"../../admin"}/x`).toBe("/familias/..%2F..%2Fadmin/x");
    const base = new URL("http://localhost:8080/api/");
    expect(resolveSpringUrl(base, "/familias/x").href).toBe("http://localhost:8080/api/familias/x");
    expect(() => resolveSpringUrl(base, "//evil.example/x")).toThrow();
    expect(() => resolveSpringUrl(base, "https://evil.example")).toThrow();
  });

  it("trata 204 sem ler JSON", async () => {
    mockFetch(new Response(null, { status: 204 }));
    const result = await springRequest({ method: "DELETE", path: "/x", accessToken: TOKEN });
    expect(result).toEqual({ ok: true, data: undefined, status: 204 });
  });

  it("mapeia 400 com erros por campo do TratadorDeErros", async () => {
    mockFetch(
      json(
        '{"status":400,"mensagem":"Dados inválidos","erros":[{"campo":"nome","mensagem":"não deve estar em branco"}]}',
        400,
      ),
    );
    const result = await springRequest({ method: "POST", path: "/x", accessToken: TOKEN, body: {} });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe("validation");
      expect(result.error.message).toBe("Dados inválidos");
      expect(result.error.fieldErrors).toEqual([{ campo: "nome", mensagem: "não deve estar em branco" }]);
    }
  });

  it("aceita Problem Details", async () => {
    mockFetch(json('{"type":"about:blank","title":"Conflict","status":409,"detail":"Registro duplicado"}', 409, "application/problem+json"));
    const result = await springRequest({ method: "POST", path: "/x", accessToken: TOKEN });
    expect(!result.ok && result.error).toMatchObject({ kind: "conflict", message: "Registro duplicado" });
  });

  it.each([
    [401, "unauthorized"],
    [403, "forbidden"],
    [404, "not_found"],
    [413, "payload_too_large"],
    [500, "server"],
    [503, "server"],
    [418, "unexpected"],
  ])("mapeia %i sem corpo para %s", async (status, kind) => {
    mockFetch(new Response(null, { status }));
    const result = await springRequest({ method: "GET", path: "/x", accessToken: TOKEN });
    expect(!result.ok && result.error.kind).toBe(kind);
    expect(!result.ok && result.error.message).toBeNull();
  });

  it("mapeia falha de rede", async () => {
    mockFetch(new TypeError("fetch failed"));
    const result = await springRequest({ method: "GET", path: "/x", accessToken: TOKEN });
    expect(!result.ok && result.error.kind).toBe("network");
  });

  it("não segue redirecionamentos", async () => {
    mockFetch(new Response(null, { status: 302, headers: { Location: "https://outro.example" } }));
    const result = await springRequest({ method: "GET", path: "/x", accessToken: TOKEN });
    expect(result.ok).toBe(false);
  });
});

describe("fetchResumoCompetencias", () => {
  it("converte o contrato em centavos sem ponto flutuante", async () => {
    mockFetch(json(RESUMO_JSON));
    const result = await fetchResumoCompetencias(FAMILIA_FICTICIA, TOKEN);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toHaveLength(3);
      expect(result.data[0]).toMatchObject({
        competencia: "2026-11",
        mesReferencia: "2026-11-01",
        receitasEfetivadas: BigInt(0),
        despesasEfetivadas: BigInt(125010),
        receitasPrevistas: BigInt(840000),
        despesasPrevistas: BigInt(312045),
      });
    }
  });

  it("recusa itens de outra família", async () => {
    mockFetch(json(RESUMO_JSON));
    const result = await fetchResumoCompetencias(OUTRA_FAMILIA, TOKEN);
    expect(!result.ok && result.error.kind).toBe("invalid_response");
  });

  it("recusa resposta fora do contrato", async () => {
    mockFetch(json('{"mensagem":"não é lista"}'));
    const result = await fetchResumoCompetencias(FAMILIA_FICTICIA, TOKEN);
    expect(!result.ok && result.error.kind).toBe("invalid_response");
  });

  it("mantém valores nulos como ausência de dado", async () => {
    mockFetch(
      json(
        `[{"familiaId":"${FAMILIA_FICTICIA}","mesReferencia":"2026-10-01","receitasEfetivadas":null,"despesasEfetivadas":1.00,"receitasPrevistas":2.00,"despesasPrevistas":3.00}]`,
      ),
    );
    const result = await fetchResumoCompetencias(FAMILIA_FICTICIA, TOKEN);
    expect(result.ok && result.data[0].receitasEfetivadas).toBeNull();
  });
});
