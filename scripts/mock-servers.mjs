#!/usr/bin/env node
/**
 * SERVIDORES SIMULADOS PARA CHECAGEM LOCAL — NÃO SÃO INTEGRAÇÃO REAL.
 *
 * Sobe em 127.0.0.1:
 *  - Supabase Auth simulado (porta 54321): login por senha, JWKS ES256,
 *    refresh sempre recusado (para simular sessão expirada) e logout.
 *  - API Spring simulada (porta 8081): resumo, categorias, contas,
 *    lançamentos e GET /imoveis, com as regras de my_house_api 994ab47
 *    (ver scripts/mock-financas.mjs).
 *
 * Todos os dados, e-mails e senhas são FICTÍCIOS e valem apenas aqui.
 * Cenários por usuário (senha de todos: senha-ficticia-123):
 *  - casal@minhacasa.test       → 200 com resumos fictícios
 *  - sem-vinculo@minhacasa.test → 403 (sem vínculo com a família)
 *  - falha@minhacasa.test       → 500 (backend com erro)
 *  - rede@minhacasa.test        → conexão encerrada (falha de rede)
 *  - expira@minhacasa.test      → token expira em 20 s e não renova
 */
import { createServer } from "node:http";
import { generateKeyPairSync, randomUUID, sign, verify } from "node:crypto";

import { criarEstado, parseBody, rotear } from "./mock-financas.mjs";
import { cadastrarImovel, prepararEstadoExtra, rotearDocumentos, rotearImoveis } from "./mock-imoveis-documentos.mjs";

const AUTH_PORT = Number(process.env.MOCK_AUTH_PORT ?? 54321);
const SPRING_PORT = Number(process.env.MOCK_SPRING_PORT ?? 8081);
const AUTH_URL = `http://127.0.0.1:${AUTH_PORT}`;
export const MOCK_FAMILY_ID = "11111111-1111-4111-8111-111111111111";
const PASSWORD = "senha-ficticia-123";

const USERS = {
  "casal@minhacasa.test": { id: "aaaaaaaa-0000-4000-8000-000000000001", ttl: 3600 },
  "sem-vinculo@minhacasa.test": { id: "aaaaaaaa-0000-4000-8000-000000000002", ttl: 3600 },
  "falha@minhacasa.test": { id: "aaaaaaaa-0000-4000-8000-000000000003", ttl: 3600 },
  "rede@minhacasa.test": { id: "aaaaaaaa-0000-4000-8000-000000000004", ttl: 3600 },
  "expira@minhacasa.test": { id: "aaaaaaaa-0000-4000-8000-000000000005", ttl: 20 },
};
const SCENARIO_BY_ID = Object.fromEntries(
  Object.entries(USERS).map(([email, u]) => [u.id, email.split("@")[0]]),
);

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const KID = randomUUID();
const JWK = { ...publicKey.export({ format: "jwk" }), kid: KID, alg: "ES256", use: "sig", key_ops: ["verify"] };

const b64url = (input) => Buffer.from(input).toString("base64url");

function signJwt(claims) {
  const header = b64url(JSON.stringify({ alg: "ES256", kid: KID, typ: "JWT" }));
  const payload = b64url(JSON.stringify(claims));
  const signature = sign("sha256", Buffer.from(`${header}.${payload}`), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return `${header}.${payload}.${b64url(signature)}`;
}

function verifyJwt(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const ok = verify(
    "sha256",
    Buffer.from(`${parts[0]}.${parts[1]}`),
    { key: publicKey, dsaEncoding: "ieee-p1363" },
    Buffer.from(parts[2], "base64url"),
  );
  if (!ok) return null;
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString());
  if (claims.aud !== "authenticated" || claims.exp * 1000 < Date.now()) return null;
  return claims;
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body));
}

async function readBody(req) {
  let data = "";
  for await (const chunk of req) data += chunk;
  try {
    return JSON.parse(data || "{}");
  } catch {
    return {};
  }
}

function userObject(email, id) {
  return {
    id,
    aud: "authenticated",
    role: "authenticated",
    email,
    email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    is_anonymous: false,
  };
}

const authServer = createServer(async (req, res) => {
  const url = new URL(req.url, AUTH_URL);
  if (req.method === "GET" && url.pathname === "/auth/v1/.well-known/jwks.json") {
    return send(res, 200, { keys: [JWK] });
  }
  if (req.method === "POST" && url.pathname === "/auth/v1/token") {
    const grant = url.searchParams.get("grant_type");
    const body = await readBody(req);
    if (grant === "password") {
      const user = USERS[String(body.email ?? "").toLowerCase()];
      if (!user || body.password !== PASSWORD) {
        return send(res, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      }
      const now = Math.floor(Date.now() / 1000);
      const email = String(body.email).toLowerCase();
      const access_token = signJwt({
        iss: `${AUTH_URL}/auth/v1`,
        sub: user.id,
        aud: "authenticated",
        exp: now + user.ttl,
        iat: now,
        email,
        role: "authenticated",
        aal: "aal1",
        session_id: randomUUID(),
        is_anonymous: false,
        app_metadata: {},
        user_metadata: {},
      });
      return send(res, 200, {
        access_token,
        token_type: "bearer",
        expires_in: user.ttl,
        expires_at: now + user.ttl,
        refresh_token: randomUUID(),
        user: userObject(email, user.id),
      });
    }
    // Refresh sempre recusado: simula sessão encerrada no servidor.
    return send(res, 400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
  }
  if (req.method === "GET" && url.pathname === "/auth/v1/user") {
    const claims = verifyJwt((req.headers.authorization ?? "").replace(/^Bearer /, ""));
    if (!claims) return send(res, 401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
    return send(res, 200, userObject(claims.email, claims.sub));
  }
  if (req.method === "POST" && url.pathname === "/auth/v1/logout") {
    res.writeHead(204).end();
    return;
  }
  send(res, 404, { msg: "not found" });
});

const RESUMOS = [
  ["2026-11-01", "0.00", "1250.10", "8400.00", "3120.45"],
  ["2026-10-01", "8400.00", "5320.33", "0.00", "180.00"],
  ["2026-08-01", "7900.00", "6150.90", "0.00", "0.00"],
];

const estado = criarEstado(MOCK_FAMILY_ID, [USERS["casal@minhacasa.test"].id, "aaaaaaaa-0000-4000-8000-000000000009"]);
prepararEstadoExtra(estado, USERS["casal@minhacasa.test"].id);

async function lerBruto(req) {
  const partes = [];
  for await (const chunk of req) partes.push(chunk);
  return Buffer.concat(partes);
}

const springServer = createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${SPRING_PORT}`);
  if (req.headers.cookie) console.warn("[spring-simulado] ALERTA: cookie recebido (não deveria)");
  const claims = verifyJwt((req.headers.authorization ?? "").replace(/^Bearer /, ""));
  if (!claims) {
    res.writeHead(401, { "WWW-Authenticate": 'Bearer error="invalid_token"' }).end();
    return;
  }
  const scenario = SCENARIO_BY_ID[claims.sub];
  if (scenario === "rede") {
    req.socket.destroy();
    return;
  }
  if (scenario === "falha") return send(res, 500, { status: 500, error: "Internal Server Error", path: url.pathname });

  // Imóveis sem familiaId na rota: restritos aos vínculos do usuário.
  if (url.pathname === "/imoveis" || url.pathname.startsWith("/imoveis/")) {
    if (scenario === "sem-vinculo") return url.pathname === "/imoveis" ? send(res, 200, "[]") : send(res, 404, { mensagem: "Imóvel não encontrado" });
    const raw = req.method === "PATCH" ? await lerBruto(req) : Buffer.alloc(0);
    let corpo = {};
    try {
      corpo = raw.length ? JSON.parse(raw.toString("utf8")) : {};
    } catch {
      return send(res, 400, { status: 400, error: "Bad Request" });
    }
    const r = rotearImoveis(estado, req.method, url.pathname, corpo);
    if (!r) return send(res, 405, { status: 405, error: "Method Not Allowed" });
    return r[1] === null ? res.writeHead(r[0]).end() : send(res, r[0], r[1]);
  }

  const familia = /^\/familias\/([^/]+)\//.exec(url.pathname);
  if (!familia) return send(res, 404, { timestamp: new Date().toISOString(), status: 404, error: "Not Found", path: url.pathname });
  const familiaId = familia[1];
  if (!/^[0-9a-f-]{36}$/i.test(familiaId)) return send(res, 400, { status: 400, error: "Bad Request", path: url.pathname });
  if (scenario === "sem-vinculo" || familiaId !== MOCK_FAMILY_ID) {
    res.writeHead(403, { "WWW-Authenticate": 'Bearer error="insufficient_scope"' }).end();
    return;
  }

  if (req.method === "POST" && url.pathname === `/familias/${familiaId}/imoveis`) {
    const raw = await lerBruto(req);
    let corpo = {};
    try {
      corpo = JSON.parse(raw.toString("utf8") || "{}");
    } catch {
      return send(res, 400, { status: 400, error: "Bad Request" });
    }
    const [status, body] = cadastrarImovel(estado, corpo, claims.sub === USERS["casal@minhacasa.test"].id);
    return body === null ? res.writeHead(status).end() : send(res, status, body);
  }

  if (url.pathname.startsWith(`/familias/${familiaId}/documentos`)) {
    const raw = req.method === "POST" || req.method === "PUT" ? await lerBruto(req) : Buffer.alloc(0);
    const r = await rotearDocumentos(estado, claims.sub, req.method, url, raw, req.headers["content-type"]);
    if (!r) return send(res, 404, { status: 404, error: "Not Found", path: url.pathname });
    if (r.body === null) return res.writeHead(r.status).end();
    if (Buffer.isBuffer(r.body)) {
      res.writeHead(r.status, r.headers);
      return res.end(r.body);
    }
    return send(res, r.status, r.body, r.headers);
  }

  if (req.method === "GET" && url.pathname === `/familias/${familiaId}/financas/resumo`) {
    // Números escritos como no Jackson (BigDecimal → número JSON).
    const body = `[${RESUMOS.map(
      ([mes, re, de, rp, dp]) =>
        `{"familiaId":"${familiaId}","mesReferencia":"${mes}","receitasEfetivadas":${re},"despesasEfetivadas":${de},"receitasPrevistas":${rp},"despesasPrevistas":${dp}}`,
    ).join(",")}]`;
    return send(res, 200, body);
  }

  let corpo = {};
  if (req.method === "POST" || req.method === "PUT" || req.method === "PATCH") {
    let texto = "";
    for await (const chunk of req) texto += chunk;
    try {
      corpo = parseBody(texto);
    } catch {
      return send(res, 400, { status: 400, error: "Bad Request" });
    }
  }
  const resposta = rotear(estado, claims.sub, req.method, url.pathname, url.searchParams, corpo);
  if (!resposta) return send(res, 404, { timestamp: new Date().toISOString(), status: 404, error: "Not Found", path: url.pathname });
  const [status, body] = resposta;
  if (body === null) {
    res.writeHead(status).end();
    return;
  }
  send(res, status, body);
});

authServer.listen(AUTH_PORT, "127.0.0.1", () => console.log(`[auth-simulado] ${AUTH_URL}`));
springServer.listen(SPRING_PORT, "127.0.0.1", () => console.log(`[spring-simulado] http://127.0.0.1:${SPRING_PORT}`));
