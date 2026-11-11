/**
 * Rotas SIMULADAS de imóveis e documentos (memória, dados fictícios),
 * reproduzindo o OpenAPI publicado e as regras do backend (`main`):
 * - GET /imoveis e GET /imoveis/{id}: só imóveis da família do usuário;
 *   outro id → 404. PATCH /imoveis/{id}: null mantém o valor (não exige
 *   ADMIN, como o backend publicado). POST /familias/{f}/imoveis: o usuário
 *   "casal" é ADMIN; duplicidade de CNM → 409.
 * - Documentos: lista só ativos; multipart com exatamente um vínculo
 *   (imóvel OU lançamento da família, senão 404/400); PDF/JPEG/PNG com
 *   assinatura conferida; até 10 MB; PUT só tipo e descrição; DELETE lógico;
 *   download devolve os bytes com Content-Disposition attachment.
 * Não substitui a integração real.
 */
import { randomUUID } from "node:crypto";

const CAMPOS = [
  "descricao", "tipoImovel", "matricula", "cnm", "cartorio", "cadastroMunicipal", "logradouro", "numero", "cidade", "uf",
  "lote", "quadra", "loteamento", "areaTerreno", "areaConstruida", "numeroHabiteSe", "dataHabiteSe", "valorImovel",
  "valorFinanciado", "valorEntrada", "dataCompra", "observacao",
];
const DECIMAIS = new Set(["areaTerreno", "areaConstruida", "valorImovel", "valorFinanciado", "valorEntrada"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const agora = () => new Date().toISOString();
const json = (v) => (v === null || v === undefined ? "null" : JSON.stringify(v));

/** Bytes mínimos de um PDF fictício. */
const PDF_FICTICIO = Buffer.from("%PDF-1.4\n% documento fictício para testes locais\n%%EOF\n");

export function prepararEstadoExtra(estado, autorId) {
  const vazio = Object.fromEntries(CAMPOS.map((c) => [c, null]));
  estado.imoveis = estado.imoveis.map((i) => ({ ...vazio, createdAt: agora(), updatedAt: agora(), ...i }));
  Object.assign(estado.imoveis[0], {
    tipoImovel: "Apartamento", logradouro: "Rua das Palmeiras Fictícias", numero: "120", cidade: "São Exemplo", uf: "SP",
    matricula: "00000-FIC", cartorio: "Cartório Fictício", areaConstruida: "68.50", valorImovel: "350000.00",
    valorEntrada: "70000.00", valorFinanciado: "280000.00", dataCompra: "2026-03-10",
  });
  estado.documentos = [
    {
      id: randomUUID(), familiaId: estado.familiaId, autorUsuarioId: autorId, imovelId: 7, lancamentoId: null, tipoDocumento: "CONTRATO",
      descricao: "Contrato de compra (fictício)", nomeOriginal: "contrato-ficticio.pdf", mimeType: "application/pdf",
      tamanhoBytes: PDF_FICTICIO.length, criadoEm: agora(), ativo: true, bytes: PDF_FICTICIO,
    },
  ];
  estado.proximoImovelId = 100;
}

const imovelJson = (i) =>
  `{"id":${i.id},` + CAMPOS.map((c) => `"${c}":${DECIMAIS.has(c) && i[c] !== null ? i[c] : json(i[c])}`).join(",") +
  `,"createdAt":${json(i.createdAt)},"updatedAt":${json(i.updatedAt)}}`;

const docJson = (d) =>
  `{"id":"${d.id}","familiaId":"${d.familiaId}","autorUsuarioId":"${d.autorUsuarioId}","imovelId":${json(d.imovelId)},` +
  `"lancamentoId":${json(d.lancamentoId)},"tipoDocumento":${json(d.tipoDocumento)},"descricao":${json(d.descricao)},` +
  `"nomeOriginal":${json(d.nomeOriginal)},"mimeType":"${d.mimeType}","tamanhoBytes":${d.tamanhoBytes},"criadoEm":"${d.criadoEm}"}`;

const daFamilia = (estado) => estado.imoveis.filter((i) => i.familiaId === estado.familiaId);
const erro400 = () => [400, JSON.stringify({ status: 400, error: "Bad Request" })];

function aplicar(imovel, body, parcial) {
  for (const c of CAMPOS) {
    const v = body[c];
    if (v === undefined || (parcial && v === null)) continue;
    imovel[c] = v === null ? null : DECIMAIS.has(c) ? String(v) : v;
  }
  imovel.updatedAt = agora();
}

/** Rotas sem família na URL. Retorna [status, corpo|null] ou null. */
/**
 * Rotas sem família na URL. `familiasDoUsuario` reproduz o findAllAutorizados:
 * imóveis de TODAS as famílias com vínculo ativo, sem indicar a família.
 */
export function rotearImoveis(estado, method, path, body, familiasDoUsuario = [estado.familiaId]) {
  const visiveis = estado.imoveis.filter((i) => familiasDoUsuario.includes(i.familiaId));
  if (path === "/imoveis" && method === "GET") return [200, `[${visiveis.map(imovelJson).join(",")}]`];
  const m = /^\/imoveis\/(\d+)$/.exec(path);
  if (!m) return null;
  const imovel = visiveis.find((i) => String(i.id) === m[1]);
  if (!imovel) return [404, JSON.stringify({ mensagem: "Imóvel não encontrado" })];
  if (method === "GET") return [200, imovelJson(imovel)];
  if (method === "PATCH") {
    if (body.cnm && estado.imoveis.some((i) => i.id !== imovel.id && i.cnm === body.cnm)) {
      return [409, JSON.stringify({ mensagem: "Já existe outro imóvel cadastrado com este CNM." })];
    }
    aplicar(imovel, body, true);
    return [200, imovelJson(imovel)];
  }
  return null;
}

/** POST /familias/{f}/imoveis (ADMIN). */
export function cadastrarImovel(estado, body, ehAdmin) {
  if (!ehAdmin) return [403, null];
  if (typeof body.descricao !== "string" || !body.descricao.trim() || body.valorImovel === null || body.valorImovel === undefined) {
    return [400, JSON.stringify({ status: 400, erros: [{ campo: "descricao", mensagem: "não deve estar em branco" }] })];
  }
  if (body.cnm && estado.imoveis.some((i) => i.cnm === body.cnm)) return [409, JSON.stringify({ mensagem: "Já existe um imóvel cadastrado com este CNM." })];
  const novo = { id: Math.max(99, ...estado.imoveis.map((i) => i.id)) + 1, familiaId: estado.familiaId, createdAt: agora() };
  for (const c of CAMPOS) novo[c] = null;
  aplicar(novo, body, false);
  estado.imoveis.push(novo);
  return [201, imovelJson(novo)];
}

const ASSINATURAS = {
  "application/pdf": (b) => b.subarray(0, 5).toString("latin1") === "%PDF-",
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
};

/**
 * Rotas /familias/{f}/documentos. `raw` é o corpo bruto (Buffer) e
 * `contentType` o cabeçalho original, para ler o multipart.
 * Retorna { status, body, headers? } ou null.
 */
export async function rotearDocumentos(estado, usuarioId, method, url, raw, contentType) {
  const base = `/familias/${estado.familiaId}/documentos`;
  const path = url.pathname;
  if (!path.startsWith(base)) return null;
  const ativos = () => estado.documentos.filter((d) => d.ativo);

  if (path === base && method === "GET") return { status: 200, body: `[${ativos().map(docJson).join(",")}]` };
  if (path === base && method === "POST") {
    const q = url.searchParams;
    const imovelId = q.get("imovelId");
    const lancamentoId = q.get("lancamentoId");
    if ((imovelId === null) === (lancamentoId === null)) return { status: 400, body: null };
    if (imovelId !== null && !daFamilia(estado).some((i) => String(i.id) === imovelId)) return { status: 404, body: null };
    if (lancamentoId !== null && !estado.lancamentos.some((l) => l.id === lancamentoId)) return { status: 404, body: null };
    const tipo = q.get("tipoDocumento") ?? "";
    const descricao = q.get("descricao") ?? "";
    if (!/^[A-Z][A-Z0-9_]{0,39}$/.test(tipo) || !descricao.trim() || descricao.length > 255) return { status: 400, body: null };
    let arquivo;
    try {
      const fd = await new Request("http://mock/", { method: "POST", headers: { "content-type": contentType ?? "" }, body: raw }).formData();
      arquivo = fd.get("arquivo");
    } catch {
      return { status: 400, body: null };
    }
    if (!(arquivo instanceof File) || arquivo.size === 0 || arquivo.size > 10 * 1024 * 1024) return { status: 400, body: null };
    const bytes = Buffer.from(await arquivo.arrayBuffer());
    const valida = ASSINATURAS[arquivo.type];
    if (!valida || !valida(bytes)) return { status: 400, body: null };
    const doc = {
      id: randomUUID(), familiaId: estado.familiaId, autorUsuarioId: usuarioId, imovelId: imovelId === null ? null : Number(imovelId),
      lancamentoId, tipoDocumento: tipo, descricao: descricao.trim(), nomeOriginal: arquivo.name.split(/[\\/]/).pop(),
      mimeType: arquivo.type, tamanhoBytes: bytes.length, criadoEm: agora(), ativo: true, bytes,
    };
    estado.documentos.push(doc);
    return { status: 201, body: docJson(doc) };
  }

  const m = new RegExp(`^${base}/([^/]+)(/download)?$`).exec(path);
  if (!m) return null;
  if (!UUID.test(m[1])) return { status: 400, body: erro400()[1] };
  const doc = ativos().find((d) => d.id === m[1]);
  if (!doc) return { status: 404, body: null };
  if (m[2] && method === "GET") {
    return {
      status: 200,
      body: doc.bytes,
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(doc.nomeOriginal)}`,
        "Content-Length": String(doc.bytes.length),
        "Cache-Control": "no-store",
      },
    };
  }
  if (m[2]) return null;
  if (method === "GET") return { status: 200, body: docJson(doc) };
  if (method === "PUT") {
    let body;
    try {
      body = JSON.parse(raw.toString("utf8"));
    } catch {
      return { status: 400, body: null };
    }
    if (!/^[A-Z][A-Z0-9_]{0,39}$/.test(String(body.tipoDocumento ?? "")) || !String(body.descricao ?? "").trim() || String(body.descricao).length > 255) {
      return { status: 400, body: null };
    }
    Object.assign(doc, { tipoDocumento: body.tipoDocumento, descricao: String(body.descricao).trim() });
    return { status: 200, body: docJson(doc) };
  }
  if (method === "DELETE") {
    doc.ativo = false;
    return { status: 204, body: null };
  }
  return null;
}
