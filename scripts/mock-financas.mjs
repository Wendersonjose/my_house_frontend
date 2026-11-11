/**
 * Rotas financeiras SIMULADAS (memória, dados fictícios), reproduzindo as
 * regras auditadas em my_house_api `main` (994ab47):
 * - categorias: lista só ativas por nome; duplicidade (tipo + nome, inclusive
 *   inativas) → 409 sem corpo; PUT em inativa → 409; DELETE = desativa (204);
 * - contas: lista só ativas por nome; saldo/data padrão 0 e hoje;
 * - lançamentos: filtro ?mes=AAAA-MM por competência e ?imovelId; ordem
 *   PREVISTO primeiro, vencimento, criado_em desc; LIMIT 500; regras de
 *   efetivadoEm, conta ativa, categoria ativa do mesmo tipo e imóvel
 *   vinculado → 400 sem corpo; validação de DTO → 400 com erros[];
 * - GET /imoveis: apenas imóveis vinculados à família do usuário.
 * Não substitui a integração real.
 */
import { randomUUID } from "node:crypto";

const hojeISO = () => new Date().toISOString();
const civil = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ""));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function criarEstado(familiaId, membros) {
  const [eu, outro] = membros;
  const cat = (nome, tipo) => ({ id: randomUUID(), nome, tipo, ativa: true });
  const categorias = [cat("Salário", "RECEITA"), cat("Mercado", "DESPESA"), cat("Energia elétrica", "DESPESA"), cat("Antiga", "DESPESA")];
  categorias[3].ativa = false;
  const conta = (nome, tipo, saldo, data) => ({ id: randomUUID(), nome, tipo, saldoInicial: saldo, dataSaldoInicial: data, ativa: true });
  const contas = [conta("Conta conjunta", "CORRENTE", "2500.00", "2026-10-01"), conta("Carteira", "CARTEIRA", "0.00", "2026-01-01")];
  const imoveis = [
    { id: 7, descricao: "Apartamento fictício", familiaId },
    { id: 9, descricao: "Terreno de outra família", familiaId: "ffffffff-ffff-4fff-8fff-ffffffffffff" },
  ];
  const lanc = (o) => ({
    id: randomUUID(),
    familiaId,
    autorUsuarioId: o.autor ?? eu,
    responsavelUsuarioId: o.autor ?? eu,
    contaId: contas[0].id,
    imovelId: null,
    observacao: null,
    efetivadoEm: null,
    criadoEm: hojeISO(),
    atualizadoEm: hojeISO(),
    ...o,
  });
  const lancamentos = [
    lanc({ categoriaId: categorias[2].id, tipo: "DESPESA", descricao: "Conta de luz", valor: "189.90", competencia: "2026-11-01", vencimento: "2026-11-05", status: "PREVISTO", imovelId: 7 }),
    lanc({ categoriaId: categorias[1].id, tipo: "DESPESA", descricao: "Feira do mês", valor: "612.35", competencia: "2026-11-01", vencimento: "2026-11-25", status: "PREVISTO" }),
    lanc({ categoriaId: categorias[0].id, tipo: "RECEITA", descricao: "Salário", valor: "8400.00", competencia: "2026-11-01", vencimento: "2026-11-05", status: "EFETIVADO", efetivadoEm: "2026-11-05", autor: outro, observacao: "Depósito fictício" }),
    lanc({ categoriaId: categorias[3].id, tipo: "DESPESA", descricao: "Assinatura antiga", valor: "39.90", competencia: "2026-10-01", vencimento: "2026-10-10", status: "CANCELADO" }),
  ];
  return { familiaId, categorias, contas, imoveis, lancamentos };
}

// ------------------------------------------------------------------ JSON

const num = (v) => (v === null || v === undefined ? "null" : String(v));
const str = (v) => (v === null || v === undefined ? "null" : JSON.stringify(v));
const catJson = (c) => `{"id":"${c.id}","nome":${str(c.nome)},"tipo":"${c.tipo}","ativa":${c.ativa}}`;
const contaJson = (c) =>
  `{"id":"${c.id}","nome":${str(c.nome)},"tipo":"${c.tipo}","saldoInicial":${num(c.saldoInicial)},"dataSaldoInicial":${str(c.dataSaldoInicial)},"ativa":${c.ativa}}`;
const lancJson = (l) =>
  `{"id":"${l.id}","familiaId":"${l.familiaId}","autorUsuarioId":"${l.autorUsuarioId}","responsavelUsuarioId":"${l.responsavelUsuarioId}",` +
  `"contaId":"${l.contaId}","categoriaId":"${l.categoriaId}","imovelId":${num(l.imovelId)},"tipo":"${l.tipo}","descricao":${str(l.descricao)},` +
  `"valor":${l.valor},"competencia":"${l.competencia}","vencimento":${str(l.vencimento)},"efetivadoEm":${str(l.efetivadoEm)},` +
  `"status":"${l.status}","observacao":${str(l.observacao)},"criadoEm":"${l.criadoEm}","atualizadoEm":"${l.atualizadoEm}"}`;
const imovelJson = (i) => `{"id":${i.id},"descricao":${str(i.descricao)},"valorImovel":350000.00}`;

/** Lê o corpo preservando o texto dos números (como o Jackson faria com BigDecimal). */
export function parseBody(text) {
  return JSON.parse(text || "{}", (_k, v, ctx) => (typeof v === "number" ? ctx.source : v));
}

const erroValidacao = (erros) => [400, JSON.stringify({ status: 400, mensagem: "Dados inválidos", erros })];
const semCorpo = (status) => [status, null];
const ok = (status, body) => [status, body];

// ------------------------------------------------------------------ Rotas

export function rotear(estado, usuarioId, method, path, query, body) {
  const base = `/familias/${estado.familiaId}/financas`;
  let m;

  // Categorias
  if (path === `${base}/categorias`) {
    if (method === "GET") {
      const lista = estado.categorias.filter((c) => c.ativa).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
      return ok(200, `[${lista.map(catJson).join(",")}]`);
    }
    if (method === "POST") {
      const erros = [];
      const nome = typeof body.nome === "string" ? body.nome.trim() : "";
      if (!nome) erros.push({ campo: "nome", mensagem: "O nome da categoria é obrigatório" });
      else if (nome.length > 100) erros.push({ campo: "nome", mensagem: "O nome deve ter no máximo 100 caracteres" });
      if (!["RECEITA", "DESPESA"].includes(body.tipo)) erros.push({ campo: "tipo", mensagem: "O tipo da categoria é obrigatório" });
      if (erros.length) return erroValidacao(erros);
      if (estado.categorias.some((c) => c.tipo === body.tipo && c.nome.toLowerCase() === nome.toLowerCase())) return semCorpo(409);
      const nova = { id: randomUUID(), nome, tipo: body.tipo, ativa: true };
      estado.categorias.push(nova);
      return ok(201, catJson(nova));
    }
  }
  if ((m = new RegExp(`^${base}/categorias/([^/]+)$`).exec(path))) {
    const c = estado.categorias.find((x) => x.id === m[1]);
    if (!c) return semCorpo(404);
    if (method === "GET") return ok(200, catJson(c));
    if (method === "PUT") {
      const nome = typeof body.nome === "string" ? body.nome.trim() : "";
      if (!nome) return erroValidacao([{ campo: "nome", mensagem: "O nome da categorio é Obrigatório" }]);
      if (!c.ativa) return semCorpo(409);
      if (c.nome.toLowerCase() !== nome.toLowerCase() && estado.categorias.some((x) => x.tipo === c.tipo && x.nome.toLowerCase() === nome.toLowerCase())) return semCorpo(409);
      c.nome = nome;
      return ok(200, catJson(c));
    }
    if (method === "DELETE") {
      c.ativa = false;
      return semCorpo(204);
    }
  }

  // Contas
  if (path === `${base}/contas`) {
    if (method === "GET") {
      const lista = estado.contas.filter((c) => c.ativa).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
      return ok(200, `[${lista.map(contaJson).join(",")}]`);
    }
    if (method === "POST") {
      const erros = [];
      const nome = typeof body.nome === "string" ? body.nome.trim() : "";
      if (!nome) erros.push({ campo: "nome", mensagem: "não deve estar em branco" });
      if (!["CORRENTE", "POUPANCA", "CARTEIRA", "INVESTIMENTO", "OUTRA"].includes(body.tipo)) erros.push({ campo: "tipo", mensagem: "não deve ser nulo" });
      if (body.saldoInicial !== undefined && body.saldoInicial !== null && !/^-?\d{1,12}(\.\d{1,2})?$/.test(body.saldoInicial)) {
        erros.push({ campo: "saldoInicial", mensagem: "valor numérico fora dos limites" });
      }
      if (erros.length) return erroValidacao(erros);
      const nova = {
        id: randomUUID(),
        nome,
        tipo: body.tipo,
        saldoInicial: body.saldoInicial ?? "0.00",
        dataSaldoInicial: body.dataSaldoInicial ?? new Date().toISOString().slice(0, 10),
        ativa: true,
      };
      estado.contas.push(nova);
      return ok(201, contaJson(nova));
    }
  }

  // Lançamentos
  if (path === `${base}/lancamentos`) {
    if (method === "GET") {
      const mes = query.get("mes");
      if (mes !== null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return [400, JSON.stringify({ status: 400, error: "Bad Request" })];
      const imovel = query.get("imovelId");
      const lista = estado.lancamentos
        .filter((l) => (mes ? l.competencia.startsWith(mes) : true) && (imovel ? String(l.imovelId) === imovel : true))
        .sort(
          (a, b) =>
            (a.status === "PREVISTO" ? 0 : 1) - (b.status === "PREVISTO" ? 0 : 1) ||
            (a.vencimento ?? "9999").localeCompare(b.vencimento ?? "9999") ||
            b.criadoEm.localeCompare(a.criadoEm),
        )
        .slice(0, 500);
      return ok(200, `[${lista.map(lancJson).join(",")}]`);
    }
    if (method === "POST") {
      const erro = validarLancamento(estado, body);
      if (erro) return erro;
      const novo = { id: randomUUID(), familiaId: estado.familiaId, autorUsuarioId: usuarioId, responsavelUsuarioId: usuarioId, ...dados(body), criadoEm: hojeISO(), atualizadoEm: hojeISO() };
      estado.lancamentos.push(novo);
      return ok(201, lancJson(novo));
    }
  }
  if ((m = new RegExp(`^${base}/lancamentos/([^/]+)/pagar$`).exec(path)) && method === "PATCH") {
    const l = estado.lancamentos.find((x) => x.id === m[1]);
    if (!l) return semCorpo(404);
    if (!body || !/^\d{4}-\d{2}-\d{2}$/.test(String(body.dataPagamento))) return [400, JSON.stringify({ status: 400, error: "Bad Request" })];
    // Como no backend real: cancelado → 409; efetivado tem a data regravada (BACK-002).
    if (l.status === "CANCELADO") return semCorpo(409);
    Object.assign(l, { status: "EFETIVADO", efetivadoEm: body.dataPagamento, atualizadoEm: hojeISO() });
    return ok(200, lancJson(l));
  }
  if ((m = new RegExp(`^${base}/lancamentos/([^/]+)$`).exec(path))) {
    if (!UUID.test(m[1])) return [400, JSON.stringify({ status: 400, error: "Bad Request" })];
    const l = estado.lancamentos.find((x) => x.id === m[1]);
    if (!l) return semCorpo(404);
    if (method === "GET") return ok(200, lancJson(l));
    if (method === "PUT") {
      const erro = validarLancamento(estado, body);
      if (erro) return erro;
      Object.assign(l, dados(body), { atualizadoEm: hojeISO() });
      return ok(200, lancJson(l));
    }
  }

  return null;
}

function dados(b) {
  return {
    contaId: b.contaId,
    categoriaId: b.categoriaId,
    imovelId: b.imovelId === null || b.imovelId === undefined ? null : Number(b.imovelId),
    tipo: b.tipo,
    descricao: b.descricao.trim(),
    valor: b.valor,
    competencia: b.competencia,
    vencimento: b.vencimento,
    status: b.status,
    efetivadoEm: b.efetivadoEm ?? null,
    observacao: b.observacao ?? null,
  };
}

function validarLancamento(estado, b) {
  const erros = [];
  if (!UUID.test(b.contaId ?? "")) erros.push({ campo: "contaId", mensagem: "não deve ser nulo" });
  if (!UUID.test(b.categoriaId ?? "")) erros.push({ campo: "categoriaId", mensagem: "não deve ser nulo" });
  if (!["RECEITA", "DESPESA"].includes(b.tipo)) erros.push({ campo: "tipo", mensagem: "não deve ser nulo" });
  if (typeof b.descricao !== "string" || !b.descricao.trim()) erros.push({ campo: "descricao", mensagem: "não deve estar em branco" });
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(b.valor ?? "") || Number(b.valor) < 0.01) erros.push({ campo: "valor", mensagem: "deve ser maior que ou igual à 0.01" });
  if (!civil(b.competencia)) erros.push({ campo: "competencia", mensagem: "não deve ser nulo" });
  if (!civil(b.vencimento)) erros.push({ campo: "vencimento", mensagem: "não deve ser nulo" });
  if (!["PREVISTO", "EFETIVADO", "CANCELADO"].includes(b.status)) erros.push({ campo: "status", mensagem: "não deve ser nulo" });
  if (erros.length) return erroValidacao(erros);
  // Regras do LancamentoService: ResponseStatusException sem mensagem no corpo.
  if (b.status === "EFETIVADO" && !b.efetivadoEm) return semCorpo(400);
  if (b.status !== "EFETIVADO" && b.efetivadoEm) return semCorpo(400);
  if (!estado.contas.some((c) => c.id === b.contaId && c.ativa)) return semCorpo(400);
  if (!estado.categorias.some((c) => c.id === b.categoriaId && c.ativa && c.tipo === b.tipo)) return semCorpo(400);
  if (b.imovelId !== null && b.imovelId !== undefined && !estado.imoveis.some((i) => String(i.id) === String(b.imovelId) && i.familiaId === estado.familiaId)) {
    return semCorpo(400);
  }
  return null;
}

/** GET /imoveis: apenas os vinculados à família do usuário (findAllAutorizados). */
export function listarImoveis(estado) {
  return `[${estado.imoveis.filter((i) => i.familiaId === estado.familiaId).map(imovelJson).join(",")}]`;
}
