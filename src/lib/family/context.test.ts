import { describe, expect, it } from "vitest";

import { resolveFamilyContext } from "./context";

const ID_FICTICIO = "11111111-1111-4111-8111-111111111111";

describe("resolveFamilyContext", () => {
  it("em produção sem descoberta de famílias fica indisponível", async () => {
    expect(await resolveFamilyContext({ NODE_ENV: "production" })).toEqual({
      status: "indisponivel",
      motivo: "descoberta-pendente",
    });
  });

  it("ignora um UUID fixo em produção", async () => {
    expect(await resolveFamilyContext({ NODE_ENV: "production", APP_DEV_FAMILY_ID: ID_FICTICIO })).toEqual({
      status: "indisponivel",
      motivo: "bloqueada-no-ambiente",
    });
  });

  it("aceita a configuração de homologação em desenvolvimento, sem tratá-la como vínculo comprovado", async () => {
    expect(await resolveFamilyContext({ NODE_ENV: "development", APP_DEV_FAMILY_ID: ID_FICTICIO })).toEqual({
      status: "selecionada",
      familiaId: ID_FICTICIO,
      origem: "configuracao-desenvolvimento",
    });
  });

  it("rejeita identificador inválido", async () => {
    expect(await resolveFamilyContext({ NODE_ENV: "development", APP_DEV_FAMILY_ID: "familia-1" })).toEqual({
      status: "indisponivel",
      motivo: "configuracao-invalida",
    });
  });
});
