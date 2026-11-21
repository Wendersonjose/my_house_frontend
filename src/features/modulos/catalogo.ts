import {
  Building2,
  FileText,
  LayoutDashboard,
  Settings,
  Wallet,
  WalletCards,
  Wrench,
  type LucideIcon,
} from "lucide-react";

/**
 * Catálogo dos módulos e da situação de cada recurso, conferido no OpenAPI
 * publicado no Railway (/v3/api-docs, 24 operações, 11/11/2026) e no código
 * da `main` do backend (85cd0d1), apenas para leitura.
 *
 * - "disponivel": interface entregue e integrada ao contrato real.
 * - "proxima-entrega": o contrato existe no código do backend; a interface
 *   ainda não foi entregue (letra da entrega em `entrega`).
 * - "bloqueado": depende de mudança no backend (motivo em `motivo`).
 *
 * "disponivel" significa integrado ao contrato publicado e testado com API
 * simulada; a homologação contra o Railway é registrada em
 * docs/INVENTARIO_SWAGGER_FRONTEND.md.
 */

export type StatusRecurso = "disponivel" | "proxima-entrega" | "bloqueado";
export type Entrega = "B" | "C" | "D" | "E";

export type Recurso = {
  nome: string;
  status: StatusRecurso;
  /** Rota real do backend (método + caminho), quando existir. */
  endpoint?: string;
  entrega?: Entrega;
  /** Obrigatório para "bloqueado": dependência do backend. */
  motivo?: string;
};

export type ModuloId = "painel" | "imoveis" | "manutencoes" | "financas" | "pagamentos" | "documentos" | "configuracoes";

export type Modulo = {
  id: ModuloId;
  href: `/${string}`;
  titulo: string;
  descricao: string;
  icon: LucideIcon;
  /** O backend exige uma família autorizada para todas as rotas do módulo. */
  escopoFamilia: boolean;
  recursos: Recurso[];
};

const F = "/familias/{familiaId}";

export const MODULOS: Modulo[] = [
  {
    id: "painel",
    href: "/painel",
    titulo: "Painel",
    descricao: "Resumo mensal da família por competência.",
    icon: LayoutDashboard,
    escopoFamilia: true,
    recursos: [
      { nome: "Resumo por competência (previsto × efetivado)", status: "disponivel", endpoint: `GET ${F}/financas/resumo` },
      { nome: "Evolução mensal (gráfico) e histórico por competência", status: "disponivel", endpoint: `GET ${F}/financas/resumo` },
      { nome: "Próximos vencimentos", status: "disponivel", endpoint: `GET ${F}/financas/lancamentos` },
      {
        nome: "Saldo consolidado das contas",
        status: "bloqueado",
        motivo: "A API devolve apenas o saldo inicial de cada conta; não há endpoint de saldo atualizado nem de transferências.",
      },
      {
        nome: "Despesas por categoria e por responsável",
        status: "bloqueado",
        motivo: "As views existem no banco (V5), mas nenhum endpoint as expõe.",
      },
    ],
  },
  {
    id: "imoveis",
    href: "/imoveis",
    titulo: "Imóveis",
    descricao: "Cadastro, aquisição e dados cartoriais dos imóveis.",
    icon: Building2,
    escopoFamilia: false,
    recursos: [
      { nome: "Listar e detalhar imóveis autorizados", status: "disponivel", endpoint: "GET /imoveis · GET /imoveis/{id}" },
      { nome: "Cadastrar imóvel na família (ADMIN)", status: "disponivel", endpoint: "POST /familias/{familiaId}/imoveis" },
      { nome: "Atualização parcial (só campos alterados)", status: "disponivel", endpoint: "PATCH /imoveis/{id}" },
      {
        nome: "Exigir ADMIN na edição e apagar campos",
        status: "bloqueado",
        motivo: "O PATCH publicado aceita qualquer membro e trata null como \"manter\"; depende do backend.",
      },
      {
        nome: "Imóveis por família",
        status: "bloqueado",
        motivo: "GET /imoveis mistura as famílias do usuário e o DTO não informa a família.",
      },
    ],
  },
  {
    id: "manutencoes",
    href: "/manutencoes",
    titulo: "Manutenções",
    descricao: "Manutenções, reformas e melhorias dos imóveis da família.",
    icon: Wrench,
    escopoFamilia: true,
    recursos: [
      {
        nome: "Cadastrar, listar, detalhar e editar manutenções",
        status: "disponivel",
        endpoint: `GET·POST ${F}/manutencoes · GET·PUT …/{manutencaoId}`,
      },
      {
        nome: "Mudar situação (cotação, espera, execução, conclusão, cancelamento)",
        status: "disponivel",
        endpoint: `PATCH ${F}/manutencoes/{manutencaoId}/{cotacao|aguardar|iniciar|concluir|cancelar}`,
      },
      {
        nome: "Fornecedores, cotações, materiais, despesas vinculadas, fotos e garantias",
        status: "bloqueado",
        motivo: "Não há contratos no backend para essas funções.",
      },
    ],
  },
  {
    id: "financas",
    href: "/financas",
    titulo: "Finanças",
    descricao: "Lançamentos, contas e categorias compartilhados pela família.",
    icon: Wallet,
    escopoFamilia: true,
    recursos: [
      {
        nome: "Categorias: listar, criar, renomear e desativar",
        status: "disponivel",
        endpoint: `GET·POST ${F}/financas/categorias · GET·PUT·DELETE …/{id}`,
      },
      { nome: "Contas: listar e criar", status: "disponivel", endpoint: `GET·POST ${F}/financas/contas` },
      {
        nome: "Contas: detalhar, editar ou desativar",
        status: "bloqueado",
        motivo: "O controller de contas só oferece GET (lista) e POST.",
      },
      {
        nome: "Lançamentos: listar por competência/imóvel, criar, detalhar e editar",
        status: "disponivel",
        endpoint: `GET·POST ${F}/financas/lancamentos?mes=AAAA-MM&imovelId= · GET·PUT …/{id}`,
      },
      {
        nome: "Nomes de autor e responsável",
        status: "bloqueado",
        motivo: "O DTO traz apenas UUIDs e não há endpoint de membros; a interface mostra \"Você\" ou \"Outro membro da família\".",
      },
      {
        nome: "Excluir lançamento",
        status: "bloqueado",
        motivo: "Não há DELETE; o cancelamento é feito pelo status CANCELADO no PUT.",
      },
      {
        nome: "Orçamentos",
        status: "bloqueado",
        motivo: "A tabela fin_orcamento e a view existem, mas não há endpoint.",
      },
      {
        nome: "Transferências entre contas",
        status: "bloqueado",
        motivo: "A tabela fin_transferencia existe, mas não há endpoint.",
      },
    ],
  },
  {
    id: "pagamentos",
    href: "/pagamentos",
    titulo: "Pagamentos",
    descricao: "Vencimentos e registro de pagamento dos lançamentos.",
    icon: WalletCards,
    escopoFamilia: true,
    recursos: [
      {
        nome: "Registrar pagamento de lançamento (data de pagamento)",
        status: "disponivel",
        endpoint: `PATCH ${F}/financas/lancamentos/{id}/pagar`,
      },
      {
        nome: "Agenda de vencimentos e histórico de efetivados",
        status: "disponivel",
        endpoint: `GET ${F}/financas/lancamentos?mes=AAAA-MM`,
      },
      { nome: "Comprovantes vinculados ao lançamento", status: "disponivel", endpoint: `POST ${F}/documentos (lancamentoId)` },
      {
        nome: "Recusar pagamento repetido (409)",
        status: "bloqueado",
        motivo: "O /pagar publicado regrava a data de um lançamento já efetivado; o frontend bloqueia antes de enviar.",
      },
    ],
  },
  {
    id: "documentos",
    href: "/documentos",
    titulo: "Documentos",
    descricao: "Arquivos do imóvel e dos lançamentos, com acesso restrito à família.",
    icon: FileText,
    escopoFamilia: true,
    recursos: [
      {
        nome: "Listar, detalhar, editar metadados e excluir (lógico)",
        status: "disponivel",
        endpoint: `GET ${F}/documentos · GET·PUT·DELETE …/{documentoId}`,
      },
      { nome: "Download autenticado", status: "disponivel", endpoint: `GET ${F}/documentos/{documentoId}/download` },
      { nome: "Envio de arquivos PDF, JPG ou PNG até 4 MB", status: "disponivel", endpoint: `POST ${F}/documentos (multipart)` },
      {
        nome: "Envio de arquivos entre 4 MB e 10 MB",
        status: "bloqueado",
        motivo: "O envio passa por uma Vercel Function (máximo de 4,5 MB por requisição) e a API não oferece URL assinada nem CORS para envio direto.",
      },
    ],
  },
  {
    id: "configuracoes",
    href: "/configuracoes",
    titulo: "Configurações",
    descricao: "Tema, sessão, família e situação da integração.",
    icon: Settings,
    escopoFamilia: false,
    recursos: [
      { nome: "Tema claro, escuro ou do sistema", status: "disponivel" },
      { nome: "Sessão e saída da conta", status: "disponivel" },
      { nome: "Família atual, papel e troca de família", status: "disponivel", endpoint: "GET /familias/minhas" },
      {
        nome: "Membros da família e convites",
        status: "bloqueado",
        motivo: "Não há endpoint de membros nem de convites na API; o papel exibido é só o do próprio usuário.",
      },
    ],
  },
];

export function getModulo(id: ModuloId): Modulo {
  const modulo = MODULOS.find((m) => m.id === id);
  if (!modulo) throw new Error(`Módulo desconhecido: ${id}`);
  return modulo;
}

/** Situação agregada do módulo para a navegação. */
export function statusDoModulo(modulo: Modulo): StatusRecurso {
  const status = modulo.recursos.map((r) => r.status);
  if (status.includes("disponivel")) return "disponivel";
  if (status.includes("proxima-entrega")) return "proxima-entrega";
  return "bloqueado";
}

export const ROTULO_STATUS: Record<StatusRecurso, string> = {
  disponivel: "Disponível",
  "proxima-entrega": "Em desenvolvimento",
  bloqueado: "Bloqueado",
};
