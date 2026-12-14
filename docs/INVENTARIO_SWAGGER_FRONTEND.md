# Inventário do Swagger × frontend

> **Fonte:** OpenAPI publicado em `https://meu-imovel-api-production.up.railway.app/v3/api-docs`, consultado em
> 11/11/2026 após a publicação de `GET /familias/minhas` (**24 operações**; única mudança desde a consulta anterior).
> Regras de negócio, códigos de erro e autorização foram conferidos **somente para leitura** no código da `main` do
> backend (`7a87fdc`), porque o OpenAPI publicado não declara esquema de segurança nem respostas de erro.
>
> **Homologação:** todas as operações foram exercitadas com `fetch` simulado (testes automatizados) e com a API
> simulada local (`npm run dev:mock`). Contra o Railway, só foi verificado que **as rotas recusam requisições sem
> token ou com token inválido (401)**. Leitura e escrita autenticadas ficam para o proprietário, com o checklist em
> [`CHECKLIST_HOMOLOGACAO.md`](CHECKLIST_HOMOLOGACAO.md): não há credencial de teste autorizada neste ambiente.

## Situações usadas

| Situação | Significado |
| --- | --- |
| **Integrada, sem homologação real** | Tela pronta, chamada real implementada no cliente Spring, testada com API simulada |
| **Parcial** | Integrada, mas com parte do comportamento limitada pela API ou pela plataforma |
| **Bloqueada por dependência** | Tela pronta, mas a ação depende de mudança no backend |
| **Não disponível na API** | Não há operação no OpenAPI; nenhuma tela promete a ação |

## Requisitos comuns

- **Autenticação:** todas as rotas exigem `Authorization: Bearer <JWT do Supabase>` (ES256, audiência
  `authenticated`). Sem token, 401. O frontend obtém o token da sessão no servidor e nunca o envia ao navegador.
- **Autorização por família:** rotas `/familias/{familiaId}/…` verificam vínculo ativo (`verificarAcesso`); sem
  vínculo, 403. Cadastro de imóvel exige papel **ADMIN** (`verificarAdministrador`).
- **Família no frontend:** resolvida só no servidor (`resolveFamilyContext`) a partir de `GET /familias/minhas`, com a
  preferência num cookie httpOnly aceito apenas se estiver na lista da API. Não há mais UUID de família por variável
  de ambiente. A seleção nunca substitui a autorização do Spring.
- **Decimais:** a API serializa `BigDecimal` como número JSON; o frontend lê o texto exato e envia decimais sem
  ponto flutuante (`DecimalLiteral`).

## Operações publicadas (24)

### Famílias

| Método e caminho | Parâmetros | Entrada | Saída | Regras HTTP | Tela | Situação |
| --- | --- | --- | --- | --- | --- | --- |
| `GET /familias/minhas` | — | — | `DadosFamiliaUsuario[]`: `id` (uuid), `nome` (string), `papel` (string; no banco `ADMIN` ou `MEMBRO`) | 200; 401 sem token. Só vínculos **ativos** do usuário do JWT, por nome | Todas as telas com família, cabeçalho, Configurações | **Integrada, sem homologação real** (401 sem token confirmado no Railway) |

### Imóveis — sem família na URL (funcionam em produção sem a descoberta de família)

| Método e caminho | Parâmetros | Entrada | Saída | Regras HTTP (código) | Tela | Situação |
| --- | --- | --- | --- | --- | --- | --- |
| `GET /imoveis` | — | — | `DadosDetalhamentoImovel[]` | 200; lista só imóveis de famílias em que o usuário é membro ativo | `/imoveis` | Integrada, sem homologação real · **mistura famílias** (BACK-003) |
| `GET /imoveis/{id}` | `id` Long | — | `DadosDetalhamentoImovel` | 404 se não autorizado ou inexistente | `/imoveis/{id}` | Integrada, sem homologação real |
| `PATCH /imoveis/{id}` | `id` Long | `DadosAtualizacaoImovel` (todos opcionais; `null` = manter) | `DadosDetalhamentoImovel` | 404; 409 duplicidade de CNM, matrícula+cartório ou cadastro municipal; **não exige ADMIN** | `/imoveis/{id}/editar` | **Parcial**: não apaga campos; ADMIN aplicado só pelo site (BACK-004) |
| `POST /familias/{familiaId}/imoveis` | `familiaId` UUID | `DadosCadastroImovel` (`descricao` obrigatória, `valorImovel` obrigatório) | `DadosDetalhamentoImovel` (201 no código; OpenAPI diz 200) | 403 sem ADMIN; 409 duplicidade | `/imoveis/novo` | Integrada, sem homologação real · exige ADMIN |

### Finanças — categorias

| Método e caminho | Entrada | Saída | Regras HTTP | Tela | Situação |
| --- | --- | --- | --- | --- | --- |
| `GET …/financas/categorias` | — | `DadosDetalhamentoCategoria[]` (só ativas) | 403 | `/financas/categorias`, formulários | Integrada, sem homologação real |
| `POST …/financas/categorias` | `nome` ≤100, `tipo` RECEITA·DESPESA | categoria (201) | 400; 409 duplicidade (inclusive desativadas) | `/financas/categorias` | Integrada, sem homologação real |
| `GET …/financas/categorias/{id}` | — | categoria (também desativada) | 404 | detalhe do lançamento (nome) | Integrada, sem homologação real |
| `PUT …/financas/categorias/{id}` | `nome` | categoria | 404; 409 duplicidade ou desativada | renomear | Integrada, sem homologação real |
| `DELETE …/financas/categorias/{id}` | — | 204 (OpenAPI diz 200) | 404 | desativar (lógico) | Integrada, sem homologação real |

### Finanças — contas

| Método e caminho | Entrada | Saída | Regras HTTP | Tela | Situação |
| --- | --- | --- | --- | --- | --- |
| `GET …/financas/contas` | — | `DadosDetalhamentoConta[]` (só ativas) | 403 | `/financas/contas`, formulários | Integrada, sem homologação real |
| `POST …/financas/contas` | `nome` ≤100, `tipo` CORRENTE·POUPANCA·CARTEIRA·INVESTIMENTO·OUTRA, `saldoInicial?`, `dataSaldoInicial?` | conta (201) | 400 | `/financas/contas` | Integrada, sem homologação real |

### Finanças — lançamentos, pagamento e resumo

| Método e caminho | Parâmetros | Entrada | Saída | Regras HTTP | Tela | Situação |
| --- | --- | --- | --- | --- | --- | --- |
| `GET …/financas/lancamentos` | `mes?` (AAAA-MM, competência), `imovelId?` | — | `DadosDetalhamentoLancamento[]` (máx. 500) | 403 | `/financas/lancamentos`, `/pagamentos`, painel, documentos | Integrada, sem homologação real |
| `POST …/financas/lancamentos` | — | `DadosCadastroLancamento`: `contaId`, `categoriaId`, `tipo`, `descricao` ≤240, `valor` ≥0,01, `competencia`, `vencimento`, `status` PREVISTO·EFETIVADO·CANCELADO; `efetivadoEm`, `imovelId`, `observacao` opcionais | lançamento (201) | 400 (conta/categoria/imóvel inválidos, regra de `efetivadoEm`) | `/financas/lancamentos/novo` | Integrada, sem homologação real |
| `GET …/financas/lancamentos/{id}` | — | — | lançamento | 404 | `/financas/lancamentos/{id}` | Integrada, sem homologação real |
| `PUT …/financas/lancamentos/{id}` | — | DTO completo | lançamento | 400; 404; **aceita qualquer transição** | `/financas/lancamentos/{id}/editar` | **Parcial**: só PREVISTO é editável no frontend (BACK-002) |
| `PATCH …/financas/lancamentos/{id}/pagar` | — | `dataPagamento` (data) | lançamento | 409 se CANCELADO; **regrava a data se EFETIVADO** | diálogo em lista, detalhe e `/pagamentos` | **Parcial**: frontend só paga PREVISTO (BACK-002) |
| `GET …/financas/resumo` | — | — | `DadosResumoCompetencia[]` por competência | 403 | `/painel` (métricas, gráfico, histórico) | Integrada, sem homologação real |

### Documentos

| Método e caminho | Parâmetros | Entrada | Saída | Regras HTTP | Tela | Situação |
| --- | --- | --- | --- | --- | --- | --- |
| `GET …/documentos` | — | — | `DadosDetalhamentoDocumento[]` (só ativos) | 403 | `/documentos` | Integrada, sem homologação real |
| `POST …/documentos` | query: `tipoDocumento` ([A-Z][A-Z0-9_]{0,39}), `descricao` ≤255, `imovelId?`, `lancamentoId?` | multipart `arquivo` (PDF, JPEG, PNG, ≤10 MB, assinatura conferida) | documento (201) | 400 (vínculo ≠ 1, formato, tamanho); 404 vínculo de outra família | `/documentos/novo` | **Parcial**: até 4 MB pelo site (limite da Vercel) |
| `GET …/documentos/{documentoId}` | — | — | documento | 404 | `/documentos/{id}` | Integrada, sem homologação real |
| `PUT …/documentos/{documentoId}` | — | `tipoDocumento`, `descricao` | documento | 400; 404 | diálogo "Editar informações" | Integrada, sem homologação real |
| `DELETE …/documentos/{documentoId}` | — | — | 204 (exclusão lógica) | 404 | confirmação "Excluir" | Integrada, sem homologação real |
| `GET …/documentos/{documentoId}/download` | — | — | bytes, `Content-Disposition: attachment`, `no-store` | 404 | `/documentos/{id}/arquivo` (route handler em streaming) | Integrada, sem homologação real · homologar arquivos > 4,5 MB na Vercel |

## Manutenções (publicadas)

> Fonte: `ManutencaoController`, DTOs e `Manutencao` do backend, lidos somente para leitura (branch
> `feat/modulo-manutencoes`, `3c78204`, em 21/11/2026). Em 14/12/2026 as 9 rotas abaixo já constavam no Swagger
> publicado (backend `main`, PR #7). A leitura e a escrita autenticadas continuam sem homologação real.

| Método e caminho | Entrada | Saída | Regras HTTP (código) | Tela | Situação |
| --- | --- | --- | --- | --- | --- |
| `GET …/manutencoes` | — | `DadosDetalhamentoManutencao[]` por `criadoEm` desc; sem filtros nem paginação | 403 sem vínculo | `/manutencoes` (tabela, Kanban, indicadores), painel | Integrada, sem homologação real |
| `POST …/manutencoes` | `imovelId` (>0), `titulo` 1–150, `descricao?`, `ambiente?` ≤100, `tipo`, `prioridade?` (padrão MEDIA), `valorEstimado?` ≥0 @Digits(12,2), `dataPrevista?`, `observacao?` | manutenção (201, status PLANEJADA) | 400 DTO inválido ou imóvel não vinculado à família | `/manutencoes/nova` | Integrada, sem homologação real |
| `GET …/manutencoes/{id}` | — | manutenção | 404 fora da família | `/manutencoes/{id}` | Integrada, sem homologação real |
| `PUT …/manutencoes/{id}` | todos os campos editáveis (`prioridade` obrigatória; sem `imovelId`) | manutenção | 409 se CONCLUIDA/CANCELADA ou conflito de versão; 404 | `/manutencoes/{id}/editar` | Integrada, sem homologação real |
| `PATCH …/{id}/cotacao` | sem corpo | manutenção | 409 transição não permitida | ações de situação | Integrada, sem homologação real |
| `PATCH …/{id}/aguardar` | sem corpo | manutenção | 409 | ações de situação | Integrada, sem homologação real |
| `PATCH …/{id}/iniciar` | sem corpo | manutenção (`dataInicio` = hoje, se vazia) | 409 | ações de situação | Integrada, sem homologação real |
| `PATCH …/{id}/concluir` | sem corpo | manutenção (`dataConclusao` = hoje) | 409 | ações de situação (com confirmação) | Integrada, sem homologação real |
| `PATCH …/{id}/cancelar` | sem corpo | manutenção | 409 | ações de situação (com confirmação) | Integrada, sem homologação real |

Transições (`Manutencao.validarTransicao`): PLANEJADA → EM_COTACAO, AGUARDANDO, EM_EXECUCAO, CANCELADA ·
EM_COTACAO → AGUARDANDO, EM_EXECUCAO, CANCELADA · AGUARDANDO → EM_COTACAO, EM_EXECUCAO, CANCELADA · EM_EXECUCAO →
AGUARDANDO, CONCLUIDA, CANCELADA · CONCLUIDA e CANCELADA são finais.

## Fornecedores e cotações (publicados)

> Fonte: `FornecedorController`, `CotacaoController`, `CotacaoService`, DTOs e migrations V10/V11 da `main` do
> backend (`6585d02`), lidos somente para leitura em 14/12/2026; as 12 rotas constam no Swagger publicado nessa data.
> 404 e 409 de `ResponseStatusException` chegam **sem mensagem** (`include-message=never`).

| Método e caminho | Entrada | Saída | Regras HTTP (código) | Tela | Situação |
| --- | --- | --- | --- | --- | --- |
| `GET /familias/{f}/fornecedores` | — | `DadosDetalhamentoFornecedor[]` por nome | 403 | formulário de cotação | Integrada, sem homologação real |
| `POST /familias/{f}/fornecedores` | `nome` 1–150, `telefone?` ≤30, `email?` (@Email) ≤150, `observacao?` (TEXT; o site limita a 5.000) | fornecedor (201) | 400; 403 (qualquer membro ativo) | diálogo "Novo fornecedor" | Integrada, sem homologação real |
| `GET /familias/{f}/fornecedores/{id}` | — | fornecedor | 404 | — (não usada) | Não usada |
| `GET …/manutencoes/{m}/cotacoes` | — | `DadosListagemCotacao[]` por `dataCotacao` desc (sem itens nem `familiaId`) | 404 manutenção fora da família | `/manutencoes/{m}/cotacoes` | Integrada, sem homologação real |
| `POST …/cotacoes` | `fornecedorId`, `numeroOrcamento?` ≤60, `dataCotacao`, `observacao?` (TEXT; o site limita a 5.000) | cotação (201, total 0, não selecionada) | 400; 404 fornecedor/manutenção; 409 manutenção finalizada | `/cotacoes/nova` | Integrada, sem homologação real |
| `GET …/cotacoes/{c}` | — | `DadosDetalhamentoCotacao` com `itens[]` | 404 (também se a cotação for de outra manutenção) | detalhe, edição, comparação | Integrada, sem homologação real |
| `PUT …/cotacoes/{c}` | `numeroOrcamento?`, `dataCotacao`, `observacao?` (TEXT; o site limita a 5.000; sem fornecedor) | cotação | 400; 404; 409 manutenção finalizada | `/cotacoes/{c}/editar` | Integrada, sem homologação real |
| `POST …/cotacoes/{c}/itens` | `descricao` 1–200, `marca?` ≤100, `unidade` 1–20 (texto livre), `quantidade` >0 @Digits(9,3), `valorUnitario` ≥0 @Digits(12,2) | cotação inteira, total recalculado (201) | 400 (inclusive subtotal > 999.999.999.999,99); 404; 409 finalizada | diálogo "Adicionar item" | Integrada, sem homologação real |
| `PUT …/cotacoes/{c}/itens/{i}` | mesmo DTO | cotação inteira | 400; 404; 409 | diálogo "Editar item" | Integrada, sem homologação real |
| `DELETE …/cotacoes/{c}/itens/{i}` | — | cotação inteira (200) | 404; 409 último item de cotação selecionada ou finalizada | "Excluir" com confirmação | Integrada, sem homologação real |
| `PUT …/cotacoes/{c}/selecionar` | sem corpo | cotação | 409 sem itens ou finalizada; idempotente | botão de seleção (lista e detalhe) | Integrada, sem homologação real |
| `PUT …/cotacoes/{c}/desmarcar` | sem corpo | cotação | 409 finalizada; idempotente | botão de seleção | Integrada, sem homologação real |

Subtotal: coluna gerada `ROUND(quantidade * valor_unitario, 2)`; total = soma dos subtotais, recalculado a cada
alteração de item. V11 removeu o índice único de seleção: **várias cotações selecionadas por manutenção**.

## Operações que o frontend precisa e o OpenAPI não tem

| Necessidade | Situação no frontend |
| --- | --- |
| Membros da família | Autor e responsável aparecem como "Você" ou "Outro membro da família"; o papel do próprio usuário vem de `GET /familias/minhas` |
| Imóveis por família | Lista de imóveis traz todas as famílias do usuário, sem identificação |
| Detalhe, edição e desativação de conta | Sem tela; Configurações e o catálogo explicam o bloqueio |
| Saldo atual, transferências, orçamentos, despesas por categoria/responsável | Views existem no banco (V5) sem endpoint; o painel não inventa esses números |
| Upload assinado (envio direto ao Storage) | Necessário para arquivos entre 4 MB e 10 MB |

## Divergências entre OpenAPI publicado e código (`main`)

| Item | OpenAPI | Código | Efeito no frontend |
| --- | --- | --- | --- |
| Status de criação (POST) | 200 | 201 Created | Nenhum: o cliente aceita qualquer 2xx |
| `DELETE` de categoria e documento | 200 | 204 No Content | Nenhum: 204 tratado como sucesso sem corpo |
| Segurança | não declarada | JWT obrigatório em todas as rotas | Documentado aqui; Swagger UI não oferece "Authorize" |
| Respostas de erro | não declaradas | 400, 403, 404, 409 (ver tabelas) | Mapeadas em `src/lib/actions/result.ts` |
| `tipoDocumento` | `string` livre | regex `[A-Z][A-Z0-9_]{0,39}` | Formulário oferece lista fixa e valida o padrão |
| `papel` em `DadosFamiliaUsuario` | `string` livre | `ADMIN` ou `MEMBRO` (CHECK no banco) | Frontend só trata `ADMIN` como administrador; qualquer outro valor é exibido como veio |

## Mapa de telas

| Rota | Operações |
| --- | --- |
| `/painel` | resumo, lançamentos (próximos vencimentos) |
| `/imoveis`, `/imoveis/{id}`, `/imoveis/{id}/editar` | `GET /imoveis`, `GET·PATCH /imoveis/{id}` |
| `/imoveis/novo` | `POST /familias/{f}/imoveis` |
| `/financas/*` | categorias, contas, lançamentos, `GET /imoveis` |
| `/pagamentos` | lançamentos, contas, categorias, `PATCH …/pagar` |
| `/documentos`, `/documentos/novo`, `/documentos/{id}` | documentos, `GET /imoveis`, lançamentos |
| `/documentos/{id}/arquivo` | `GET …/documentos/{id}/download` |
| `/configuracoes` | `GET /familias/minhas` (família atual, papel e troca de família) |
| Todas as telas com família e o cabeçalho | `GET /familias/minhas` (uma consulta por requisição) |
