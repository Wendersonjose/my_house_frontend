import {
  Building2,
  FileText,
  LayoutDashboard,
  Settings,
  Wallet,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

/**
 * Catálogo dos módulos e da situação de cada recurso, com base na auditoria
 * do backend (my_house_api, `main` = 994ab47, auditada em 10/11/2026).
 *
 * - "disponivel": interface entregue e integrada ao contrato real.
 * - "proxima-entrega": o contrato existe no código do backend; a interface
 *   ainda não foi entregue (letra da entrega em `entrega`).
 * - "bloqueado": depende de mudança no backend (motivo em `motivo`).
 *
 * Existir no código não prova que a rota está publicada no Railway: sem JWT
 * a API responde 401 a qualquer caminho e o OpenAPI está desligado em produção.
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

export type ModuloId = "painel" | "imoveis" | "financas" | "pagamentos" | "documentos" | "configuracoes";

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
      { nome: "Gráficos e comparação entre competências", status: "proxima-entrega", endpoint: `GET ${F}/financas/resumo`, entrega: "D" },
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
      {
        nome: "Listar e detalhar imóveis autorizados",
        status: "proxima-entrega",
        endpoint: "GET /imoveis · GET /imoveis/{id}",
        entrega: "B",
        motivo: "A API devolve apenas imóveis de famílias em que o usuário é membro ativo.",
      },
      {
        nome: "Cadastrar imóvel na família",
        status: "proxima-entrega",
        endpoint: "POST /familias/{familiaId}/imoveis",
        entrega: "B",
        motivo: "Exige papel ADMIN na família; o frontend ainda não consegue saber o papel antes de tentar (sem endpoint de membros).",
      },
      { nome: "Atualização parcial", status: "proxima-entrega", endpoint: "PATCH /imoveis/{id}", entrega: "B" },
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
        status: "proxima-entrega",
        endpoint: `PATCH ${F}/financas/lancamentos/{id}/pagar`,
        entrega: "E",
      },
      {
        nome: "Agenda de vencimentos",
        status: "proxima-entrega",
        endpoint: `GET ${F}/financas/lancamentos?mes=AAAA-MM`,
        entrega: "E",
        motivo: "O filtro é por competência: vencimentos de outras competências não entram no recorte.",
      },
      {
        nome: "Comprovantes vinculados ao lançamento",
        status: "proxima-entrega",
        endpoint: `POST ${F}/documentos (lancamentoId)`,
        entrega: "E",
      },
      {
        nome: "Histórico de pagamentos dedicado",
        status: "bloqueado",
        motivo: "Não há endpoint próprio; apenas lançamentos com status EFETIVADO e efetivadoEm.",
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
        status: "proxima-entrega",
        endpoint: `GET ${F}/documentos · GET·PUT·DELETE …/{documentoId}`,
        entrega: "E",
      },
      {
        nome: "Download autenticado",
        status: "proxima-entrega",
        endpoint: `GET ${F}/documentos/{documentoId}/download`,
        entrega: "E",
      },
      {
        nome: "Envio de arquivos (PDF, JPG, PNG até 10 MB)",
        status: "bloqueado",
        endpoint: `POST ${F}/documentos (multipart)`,
        motivo: "10 MB excede o limite de 4,5 MB de uma Vercel Function, e a API não tem CORS para envio direto do navegador.",
      },
    ],
  },
  {
    id: "configuracoes",
    href: "/configuracoes",
    titulo: "Configurações",
    descricao: "Tema, conta e situação da integração.",
    icon: Settings,
    escopoFamilia: false,
    recursos: [
      { nome: "Tema claro, escuro ou do sistema", status: "disponivel" },
      { nome: "Sessão e saída da conta", status: "disponivel" },
      {
        nome: "Famílias do usuário e seleção de família",
        status: "bloqueado",
        motivo: "A descoberta de famílias está em desenvolvimento no backend (sem contrato publicado).",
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
