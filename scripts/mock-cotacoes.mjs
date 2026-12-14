/**
 * Rotas SIMULADAS de fornecedores e cotações (memória, dados fictícios),
 * reproduzindo FornecedorController/Service e CotacaoController/Service da
 * main do backend (6585d02, Flyway V10/V11):
 * - várias cotações selecionadas por manutenção (seleção múltipla);
 * - selecionar sem itens → 409; selecionar/desmarcar são idempotentes;
 * - excluir o último item de cotação selecionada → 409;
 * - qualquer alteração em manutenção CONCLUIDA/CANCELADA → 409;
 * - subtotal = ROUND(quantidade × valor unitário, 2); total = soma;
 * - 404/409 de ResponseStatusException SEM mensagem (include-message=never),
 *   como o erro padrão do Spring Boot.
 * Não substitui a integração real.
 */
import { randomUUID } from "node:crypto";

const LIMITE = BigInt("99999999999999"); // 999.999.999.999,99 em centavos
const json = (v) => (v === null || v === undefined ? "null" : JSON.stringify(v));

// ---------- decimais exatos (texto ↔ bigint) ----------

function paraInteiro(texto, casas) {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(String(texto ?? "").trim());
  if (!m) return null;
  const frac = m[2] ?? "";
  if (frac.length > casas) return null;
  return BigInt(m[1]) * BigInt(10) ** BigInt(casas) + BigInt(frac.padEnd(casas, "0") || "0");
}
function paraTexto(v, casas) {
  const base = BigInt(10) ** BigInt(casas);
  return `${(v / base).toString()}.${(v % base).toString().padStart(casas, "0")}`;
}
const subtotal = (qMil, vCent) => (qMil * vCent + BigInt(500)) / BigInt(1000);

// ---------- respostas ----------

const erroSpring = (status, path) =>
  [status, JSON.stringify({ timestamp: new Date().toISOString(), status, error: status === 409 ? "Conflict" : status === 404 ? "Not Found" : "Bad Request", path })];
const erroValidacao = (erros) => [400, JSON.stringify({ status: 400, mensagem: "Dados inválidos", erros })];

const fornecedorJson = (f) =>
  `{"id":"${f.id}","familiaId":"${f.familiaId}","nome":${json(f.nome)},"telefone":${json(f.telefone)},"email":${json(f.email)},"observacao":${json(f.observacao)},"criadoEm":"${f.criadoEm}"}`;

function total(estado, c) {
  return estado.itensCotacao.filter((i) => i.cotacaoId === c.id).reduce((s, i) => s + subtotal(i.quantidade, i.valorUnitario), BigInt(0));
}
const nomeFornecedor = (estado, c) => estado.fornecedores.find((f) => f.id === c.fornecedorId)?.nome ?? null;
const itemJson = (i) =>
  `{"id":"${i.id}","descricao":${json(i.descricao)},"marca":${json(i.marca)},"unidade":${json(i.unidade)},"quantidade":${paraTexto(i.quantidade, 3)},` +
  `"valorUnitario":${paraTexto(i.valorUnitario, 2)},"subtotal":${paraTexto(subtotal(i.quantidade, i.valorUnitario), 2)}}`;
const resumoJson = (estado, c) =>
  `{"id":"${c.id}","manutencaoId":"${c.manutencaoId}","fornecedorId":"${c.fornecedorId}","nomeFornecedor":${json(nomeFornecedor(estado, c))},` +
  `"numeroOrcamento":${json(c.numeroOrcamento)},"dataCotacao":"${c.dataCotacao}","valorTotal":${paraTexto(total(estado, c), 2)},"selecionada":${c.selecionada}}`;
const detalheJson = (estado, c) =>
  `{"id":"${c.id}","familiaId":"${c.familiaId}","manutencaoId":"${c.manutencaoId}","fornecedorId":"${c.fornecedorId}","nomeFornecedor":${json(nomeFornecedor(estado, c))},` +
  `"numeroOrcamento":${json(c.numeroOrcamento)},"dataCotacao":"${c.dataCotacao}","valorTotal":${paraTexto(total(estado, c), 2)},"selecionada":${c.selecionada},` +
  `"observacao":${json(c.observacao)},"criadoEm":"${c.criadoEm}","atualizadoEm":"${c.atualizadoEm}",` +
  // Sem ORDER BY no backend: a ordem dos itens não é garantida.
  `"itens":[${estado.itensCotacao.filter((i) => i.cotacaoId === c.id).map(itemJson).join(",")}]}`;

// ---------- dados fictícios ----------

const diasAtras = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

export function prepararCotacoes(estado) {
  const agora = new Date().toISOString();
  const f = (nome, extra = {}) => ({ id: randomUUID(), familiaId: estado.familiaId, nome, telefone: null, email: null, observacao: null, criadoEm: agora, ...extra });
  const tintas = f("Tintas Exemplo Ltda (fictício)", { telefone: "(00) 0000-0000", email: "contato@exemplo.test" });
  const pintor = f("Pintor Autônomo Exemplo (fictício)");
  const casa = f("Casa das Tintas Fictícia");
  const pendente = f("Fornecedor Sem Proposta (fictício)");
  estado.fornecedores = [tintas, pintor, casa, pendente];
  estado.cotacoes = [];
  estado.itensCotacao = [];

  const fachada = estado.manutencoes.find((m) => m.status === "EM_COTACAO");
  const chuveiro = estado.manutencoes.find((m) => m.status === "CONCLUIDA");
  const cot = (m, forn, o, itens) => {
    const c = { id: randomUUID(), familiaId: estado.familiaId, manutencaoId: m.id, fornecedorId: forn.id, numeroOrcamento: null, observacao: null, selecionada: false, criadoEm: agora, atualizadoEm: agora, ...o };
    estado.cotacoes.push(c);
    for (const [descricao, unidade, q, v, marca = null] of itens) {
      estado.itensCotacao.push({ id: randomUUID(), cotacaoId: c.id, descricao, marca, unidade, quantidade: paraInteiro(q, 3), valorUnitario: paraInteiro(v, 2) });
    }
  };
  if (fachada) {
    cot(fachada, tintas, { numeroOrcamento: "ORC-001", dataCotacao: diasAtras(6), selecionada: true, observacao: "Entrega em 5 dias úteis (fictício)." }, [
      ["Tinta acrílica fosca 18L", "UN", "6", "389.90", "Marca A"],
      ["Rolo de lã 23cm", "UN", "4", "32.50"],
    ]);
    cot(fachada, pintor, { dataCotacao: diasAtras(5), selecionada: true }, [["Mão de obra de pintura da fachada", "SERV", "1", "2200.00"]]);
    cot(fachada, casa, { numeroOrcamento: "77/2026", dataCotacao: diasAtras(3) }, [
      ["Tinta acrílica fosca 18L", "UN", "6", "412.00", "Marca B"],
      ["rolo de lã  23cm", "un", "4", "29.90"],
      ["Fita crepe 48mm", "UN", "10", "8.75"],
    ]);
    cot(fachada, pendente, { dataCotacao: diasAtras(1), observacao: "Aguardando itens (fictício)." }, []);
  }
  if (chuveiro) {
    cot(chuveiro, casa, { dataCotacao: diasAtras(25), selecionada: true }, [["Chuveiro elétrico 220V", "UN", "1", "189.90"]]);
  }
}

// ---------- validação dos DTOs ----------

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;
const texto = (v) => (typeof v === "string" ? v : null);

function validarCotacao(body, cadastro) {
  const erros = [];
  if (cadastro && !UUID_RE.test(String(body.fornecedorId ?? ""))) erros.push({ campo: "fornecedorId", mensagem: "não deve ser nulo" });
  if (texto(body.numeroOrcamento) && body.numeroOrcamento.length > 60) erros.push({ campo: "numeroOrcamento", mensagem: "tamanho deve ser entre 0 e 60" });
  if (!DATA_RE.test(String(body.dataCotacao ?? ""))) erros.push({ campo: "dataCotacao", mensagem: "não deve ser nulo" });
  return erros.length ? erroValidacao(erros) : null;
}

function validarItem(body) {
  const erros = [];
  const descricao = texto(body.descricao)?.trim() ?? "";
  const unidade = texto(body.unidade)?.trim() ?? "";
  if (!descricao) erros.push({ campo: "descricao", mensagem: "não deve estar em branco" });
  if ((texto(body.descricao) ?? "").length > 200) erros.push({ campo: "descricao", mensagem: "tamanho deve ser entre 0 e 200" });
  if ((texto(body.marca) ?? "").length > 100) erros.push({ campo: "marca", mensagem: "tamanho deve ser entre 0 e 100" });
  if (!unidade) erros.push({ campo: "unidade", mensagem: "não deve estar em branco" });
  if ((texto(body.unidade) ?? "").length > 20) erros.push({ campo: "unidade", mensagem: "tamanho deve ser entre 0 e 20" });
  const q = paraInteiro(body.quantidade, 3);
  if (q === null || q <= BigInt(0) || q > BigInt("999999999999")) erros.push({ campo: "quantidade", mensagem: "deve ser maior que 0" });
  const v = paraInteiro(body.valorUnitario, 2);
  if (v === null || v > LIMITE) erros.push({ campo: "valorUnitario", mensagem: "deve ser maior ou igual a 0" });
  return erros.length ? { erro: erroValidacao(erros) } : { q, v, descricao, unidade, marca: texto(body.marca) };
}

function validarFornecedor(body) {
  const erros = [];
  const nome = texto(body.nome)?.trim() ?? "";
  if (!nome) erros.push({ campo: "nome", mensagem: "O nome do fornecedor é obrigatório" });
  if (nome.length > 150) erros.push({ campo: "nome", mensagem: "tamanho deve ser entre 0 e 150" });
  if ((texto(body.telefone) ?? "").length > 30) erros.push({ campo: "telefone", mensagem: "tamanho deve ser entre 0 e 30" });
  if (texto(body.email) && !/^[^\s@]+@[^\s@]+$/.test(body.email)) erros.push({ campo: "email", mensagem: "Informe um e-mail válido" });
  return erros.length ? erroValidacao(erros) : null;
}

// ---------- rotas ----------

/** Retorna [status, corpo|null] ou null quando a rota não é deste módulo. */
export function rotearCotacoes(estado, method, path, body) {
  estado.fornecedores ??= [];
  estado.cotacoes ??= [];
  estado.itensCotacao ??= [];
  const raiz = `/familias/${estado.familiaId}`;

  // Fornecedores
  if (path === `${raiz}/fornecedores`) {
    if (method === "GET") {
      const lista = [...estado.fornecedores].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
      return [200, `[${lista.map(fornecedorJson).join(",")}]`];
    }
    if (method === "POST") {
      const erro = validarFornecedor(body);
      if (erro) return erro;
      const f = { id: randomUUID(), familiaId: estado.familiaId, nome: body.nome.trim(), telefone: texto(body.telefone), email: texto(body.email), observacao: texto(body.observacao), criadoEm: new Date().toISOString() };
      estado.fornecedores.push(f);
      return [201, fornecedorJson(f)];
    }
  }
  const rf = new RegExp(`^${raiz}/fornecedores/([^/]+)$`).exec(path);
  if (rf && method === "GET") {
    const f = estado.fornecedores.find((x) => x.id === rf[1]);
    return f ? [200, fornecedorJson(f)] : erroSpring(404, path);
  }

  // Cotações
  const r = new RegExp(`^${raiz}/manutencoes/([^/]+)/cotacoes(?:/([^/]+)(?:/(itens|selecionar|desmarcar)(?:/([^/]+))?)?)?$`).exec(path);
  if (!r) return null;
  const [, manutencaoId, cotacaoId, sub, itemId] = r;
  const m = (estado.manutencoes ?? []).find((x) => x.id === manutencaoId);
  if (!m) return erroSpring(404, path);
  const leitura = method === "GET";
  if (!leitura && (m.status === "CONCLUIDA" || m.status === "CANCELADA")) return erroSpring(409, path);

  if (!cotacaoId) {
    if (method === "GET") {
      const lista = estado.cotacoes.filter((c) => c.manutencaoId === m.id).sort((a, b) => b.dataCotacao.localeCompare(a.dataCotacao));
      return [200, `[${lista.map((c) => resumoJson(estado, c)).join(",")}]`];
    }
    if (method === "POST") {
      const erro = validarCotacao(body, true);
      if (erro) return erro;
      const forn = estado.fornecedores.find((f) => f.id === String(body.fornecedorId).toLowerCase());
      if (!forn) return erroSpring(404, path);
      const agora = new Date().toISOString();
      const c = { id: randomUUID(), familiaId: estado.familiaId, manutencaoId: m.id, fornecedorId: forn.id, numeroOrcamento: texto(body.numeroOrcamento), dataCotacao: body.dataCotacao, observacao: texto(body.observacao), selecionada: false, criadoEm: agora, atualizadoEm: agora };
      estado.cotacoes.push(c);
      return [201, detalheJson(estado, c)];
    }
    return null;
  }

  const c = estado.cotacoes.find((x) => x.id === cotacaoId && x.manutencaoId === m.id);
  if (!c) return erroSpring(404, path);
  const tocar = () => (c.atualizadoEm = new Date().toISOString());

  if (!sub) {
    if (method === "GET") return [200, detalheJson(estado, c)];
    if (method === "PUT") {
      const erro = validarCotacao(body, false);
      if (erro) return erro;
      Object.assign(c, { numeroOrcamento: texto(body.numeroOrcamento), dataCotacao: body.dataCotacao, observacao: texto(body.observacao) });
      tocar();
      return [200, detalheJson(estado, c)];
    }
    return null;
  }

  if (sub === "selecionar" && method === "PUT" && !itemId) {
    if (!estado.itensCotacao.some((i) => i.cotacaoId === c.id)) return erroSpring(409, path);
    if (!c.selecionada) {
      c.selecionada = true;
      tocar();
    }
    return [200, detalheJson(estado, c)];
  }
  if (sub === "desmarcar" && method === "PUT" && !itemId) {
    if (c.selecionada) {
      c.selecionada = false;
      tocar();
    }
    return [200, detalheJson(estado, c)];
  }

  if (sub === "itens") {
    if (!itemId && method === "POST") {
      const v = validarItem(body);
      if (v.erro) return v.erro;
      if (subtotal(v.q, v.v) > LIMITE) return erroSpring(400, path);
      estado.itensCotacao.push({ id: randomUUID(), cotacaoId: c.id, descricao: v.descricao, marca: v.marca, unidade: v.unidade, quantidade: v.q, valorUnitario: v.v });
      tocar();
      return [201, detalheJson(estado, c)];
    }
    if (itemId) {
      const item = estado.itensCotacao.find((i) => i.id === itemId && i.cotacaoId === c.id);
      if (!item) return erroSpring(404, path);
      if (method === "PUT") {
        const v = validarItem(body);
        if (v.erro) return v.erro;
        if (subtotal(v.q, v.v) > LIMITE) return erroSpring(400, path);
        Object.assign(item, { descricao: v.descricao, marca: v.marca, unidade: v.unidade, quantidade: v.q, valorUnitario: v.v });
        tocar();
        return [200, detalheJson(estado, c)];
      }
      if (method === "DELETE") {
        const qtd = estado.itensCotacao.filter((i) => i.cotacaoId === c.id).length;
        if (c.selecionada && qtd === 1) return erroSpring(409, path);
        estado.itensCotacao = estado.itensCotacao.filter((i) => i.id !== item.id);
        tocar();
        return [200, detalheJson(estado, c)];
      }
    }
  }
  return null;
}
