/**
 * Rotas SIMULADAS de manutenções (memória, dados fictícios), reproduzindo
 * o ManutencaoController/Service da branch feat/modulo-manutencoes (3c78204):
 * - lista por criadoEm desc; 404 para id de outra família;
 * - POST: imóvel precisa estar vinculado à família (400), status PLANEJADA,
 *   prioridade padrão MEDIA, validação do DTO (400 com erros[]);
 * - PUT: 409 se CONCLUIDA/CANCELADA;
 * - PATCH {cotacao|aguardar|iniciar|concluir|cancelar} sem corpo, 409 em
 *   transição não permitida; iniciar define dataInicio; concluir define
 *   dataConclusao.
 * Não substitui a integração real.
 */
import { randomUUID } from "node:crypto";

const TRANSICOES = {
  PLANEJADA: ["EM_COTACAO", "AGUARDANDO", "EM_EXECUCAO", "CANCELADA"],
  EM_COTACAO: ["AGUARDANDO", "EM_EXECUCAO", "CANCELADA"],
  AGUARDANDO: ["EM_COTACAO", "EM_EXECUCAO", "CANCELADA"],
  EM_EXECUCAO: ["AGUARDANDO", "CONCLUIDA", "CANCELADA"],
  CONCLUIDA: [],
  CANCELADA: [],
};
const ACAO = { cotacao: "EM_COTACAO", aguardar: "AGUARDANDO", iniciar: "EM_EXECUCAO", concluir: "CONCLUIDA", cancelar: "CANCELADA" };
const TIPOS = ["PREVENTIVA", "CORRETIVA", "REFORMA", "MELHORIA"];
const PRIORIDADES = ["BAIXA", "MEDIA", "ALTA", "URGENTE"];

const hojeCivil = () => new Date().toISOString().slice(0, 10);
const diasAtras = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const json = (v) => (v === null || v === undefined ? "null" : JSON.stringify(v));

export function prepararManutencoes(estado, autorId, imovelId) {
  const m = (o, criadoHa) => ({
    id: randomUUID(),
    familiaId: estado.familiaId,
    imovelId,
    autorUsuarioId: autorId,
    descricao: null,
    ambiente: null,
    tipo: "PREVENTIVA",
    prioridade: "MEDIA",
    status: "PLANEJADA",
    valorEstimado: null,
    dataPrevista: null,
    dataInicio: null,
    dataConclusao: null,
    observacao: null,
    criadoEm: new Date(Date.now() - criadoHa * 3_600_000).toISOString(),
    atualizadoEm: new Date(Date.now() - criadoHa * 3_600_000).toISOString(),
    ...o,
  });
  estado.manutencoes = [
    m({ titulo: "Revisão do aquecedor (fictícia)", ambiente: "Área de serviço", valorEstimado: "350.00", dataPrevista: diasAtras(-10) }, 1),
    m({ titulo: "Vazamento na pia (fictício)", ambiente: "Cozinha", tipo: "CORRETIVA", prioridade: "URGENTE", status: "EM_EXECUCAO", valorEstimado: "480.90", dataPrevista: diasAtras(3), dataInicio: diasAtras(2) }, 2),
    m({ titulo: "Pintura da fachada (fictícia)", ambiente: "Fachada", tipo: "REFORMA", prioridade: "ALTA", status: "EM_COTACAO", valorEstimado: "4200.00", dataPrevista: diasAtras(-30) }, 3),
    m({ titulo: "Troca do chuveiro (fictícia)", ambiente: "Banheiro", tipo: "CORRETIVA", status: "CONCLUIDA", valorEstimado: "220.00", dataPrevista: diasAtras(20), dataInicio: diasAtras(21), dataConclusao: diasAtras(20) }, 4),
    m({ titulo: "Câmera na garagem (fictícia)", ambiente: "Garagem", tipo: "MELHORIA", prioridade: "BAIXA", status: "CANCELADA" }, 5),
  ];
}

const mJson = (m) =>
  `{"id":"${m.id}","familiaId":"${m.familiaId}","imovelId":${m.imovelId},"autorUsuarioId":"${m.autorUsuarioId}",` +
  `"titulo":${json(m.titulo)},"descricao":${json(m.descricao)},"ambiente":${json(m.ambiente)},"tipo":"${m.tipo}",` +
  `"prioridade":"${m.prioridade}","status":"${m.status}","valorEstimado":${m.valorEstimado === null ? "null" : m.valorEstimado},` +
  `"dataPrevista":${json(m.dataPrevista)},"dataInicio":${json(m.dataInicio)},"dataConclusao":${json(m.dataConclusao)},` +
  `"observacao":${json(m.observacao)},"criadoEm":"${m.criadoEm}","atualizadoEm":"${m.atualizadoEm}"}`;

const conflito = (mensagem) => [409, JSON.stringify({ mensagem })];

function validar(body, cadastro) {
  const erros = [];
  const titulo = typeof body.titulo === "string" ? body.titulo.trim() : "";
  if (cadastro && !(/^[1-9]\d*$/.test(String(body.imovelId ?? "")))) erros.push({ campo: "imovelId", mensagem: "deve ser maior que 0" });
  if (!titulo) erros.push({ campo: "titulo", mensagem: "não deve estar em branco" });
  if (titulo.length > 150) erros.push({ campo: "titulo", mensagem: "tamanho deve ser entre 0 e 150" });
  if (body.ambiente && String(body.ambiente).length > 100) erros.push({ campo: "ambiente", mensagem: "tamanho deve ser entre 0 e 100" });
  if (!TIPOS.includes(body.tipo)) erros.push({ campo: "tipo", mensagem: "não deve ser nulo" });
  if (!cadastro && !PRIORIDADES.includes(body.prioridade)) erros.push({ campo: "prioridade", mensagem: "não deve ser nulo" });
  if (body.valorEstimado !== null && body.valorEstimado !== undefined && !(Number(body.valorEstimado) >= 0)) {
    erros.push({ campo: "valorEstimado", mensagem: "deve ser maior ou igual a 0" });
  }
  return erros.length ? [400, JSON.stringify({ status: 400, mensagem: "Dados inválidos", erros })] : null;
}

function aplicar(m, body) {
  Object.assign(m, {
    titulo: body.titulo.trim(),
    descricao: body.descricao ?? null,
    ambiente: body.ambiente ?? null,
    tipo: body.tipo,
    prioridade: body.prioridade ?? m.prioridade ?? "MEDIA",
    valorEstimado: body.valorEstimado === null || body.valorEstimado === undefined ? null : String(body.valorEstimado),
    dataPrevista: body.dataPrevista ?? null,
    observacao: body.observacao ?? null,
    atualizadoEm: new Date().toISOString(),
  });
}

/**
 * Retorna [status, corpo|null] ou null. `imoveisDaFamilia` = ids vinculados
 * à família (fin_imovel_familia).
 */
export function rotearManutencoes(estado, usuarioId, method, path, body, imoveisDaFamilia) {
  const base = `/familias/${estado.familiaId}/manutencoes`;
  if (!path.startsWith(base)) return null;
  estado.manutencoes ??= [];
  if (path === base && method === "GET") {
    const lista = [...estado.manutencoes].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    return [200, `[${lista.map(mJson).join(",")}]`];
  }
  if (path === base && method === "POST") {
    const erro = validar(body, true);
    if (erro) return erro;
    const imovelId = Number(body.imovelId);
    if (!imoveisDaFamilia.includes(imovelId)) return [400, JSON.stringify({ mensagem: "Imóvel não vinculado a esta família." })];
    const agora = new Date().toISOString();
    const m = { id: randomUUID(), familiaId: estado.familiaId, imovelId, autorUsuarioId: usuarioId, status: "PLANEJADA", dataInicio: null, dataConclusao: null, criadoEm: agora, prioridade: "MEDIA" };
    aplicar(m, body);
    estado.manutencoes.push(m);
    return [201, mJson(m)];
  }
  const r = new RegExp(`^${base}/([^/]+)(?:/(cotacao|aguardar|iniciar|concluir|cancelar))?$`).exec(path);
  if (!r) return null;
  const m = estado.manutencoes.find((x) => x.id === r[1]);
  if (!m) return [404, JSON.stringify({ mensagem: "Manutenção não encontrada." })];
  if (!r[2] && method === "GET") return [200, mJson(m)];
  if (!r[2] && method === "PUT") {
    const erro = validar(body, false);
    if (erro) return erro;
    if (m.status === "CONCLUIDA" || m.status === "CANCELADA") return conflito("Não é permitido atualizar uma manutenção finalizada.");
    aplicar(m, body);
    return [200, mJson(m)];
  }
  if (r[2] && method === "PATCH") {
    const destino = ACAO[r[2]];
    if (!TRANSICOES[m.status].includes(destino)) return conflito(`Transição de status não permitida: ${m.status} -> ${destino}`);
    if (destino === "EM_EXECUCAO" && !m.dataInicio) m.dataInicio = hojeCivil();
    if (destino === "CONCLUIDA") m.dataConclusao = hojeCivil();
    m.status = destino;
    m.atualizadoEm = new Date().toISOString();
    return [200, mJson(m)];
  }
  return null;
}
