# Inventário do Swagger × frontend

> **Fonte:** OpenAPI publicado em `https://meu-imovel-api-production.up.railway.app/v3/api-docs`, consultado em
> 11/11/2026 (23 operações, documento inalterado entre as consultas do dia). Regras de negócio, códigos de erro e
> autorização foram conferidos **somente para leitura** no código da `main` do backend (`85cd0d1`), porque o OpenAPI
> publicado não declara esquema de segurança nem respostas de erro.
>
> **Homologação:** todas as operações abaixo foram exercitadas com `fetch` simulado (testes automatizados) e com a
> API simulada local (`npm run dev:mock`). **Nenhuma foi executada contra o Railway**: não há credencial de teste
> autorizada neste ambiente e as rotas com família dependem de `GET /familias/minhas`, que não existe.

## Situações usadas

| Situação | Significado |
| --- | --- |
| **Integrada, sem homologação real** | Tela pronta, chamada real implementada no cliente Spring, testada com API simulada |
| **Parcial** | Integrada, mas com parte do comportamento limitada pela API ou pela plataforma |
| **Bloqueada por dependência** | Tela pronta, mas inacessível em produção até o backend publicar um contrato |
| **Não disponível na API** | Não há operação no OpenAPI; nenhuma tela promete a ação |

## Requisitos comuns

- **Autenticação:** todas as rotas exigem `Authorization: Bearer <JWT do Supabase>` (ES256, audiência
  `authenticated`). Sem token, 401. O frontend obtém o token da sessão no servidor e nunca o envia ao navegador.
- **Autorização por família:** rotas `/familias/{familiaId}/…` verificam vínculo ativo (`verificarAcesso`); sem
  vínculo, 403. Cadastro de imóvel exige papel **ADMIN** (`verificarAdministrador`).
- **Família no frontend:** resolvida só no servidor (`resolveFamilyContext`). Em produção fica **indisponível**
  enquanto `GET /familias/minhas` não existir; `APP_DEV_FAMILY_ID` só vale em `next dev` ou ambiente isolado.
- **Decimais:** a API serializa `BigDecimal` como número JSON; o frontend lê o texto exato e envia decimais sem
  ponto flutuante (`DecimalLiteral`).

## Operações publicadas (23)

### Imóveis — sem família na URL (funcionam em produção sem a descoberta de família)

| Método e caminho | Parâmetros | Entrada | Saída | Regras HTTP (código) | Tela | Situação |
| --- | --- | --- | --- | --- | --- | --- |
| `GET /imoveis` | — | — | `DadosDetalhamentoImovel[]` | 200; lista só imóveis de famílias em que o usuário é membro ativo | `/imoveis` | Integrada, sem homologação real · **mistura famílias** (BACK-003) |
| `GET /imoveis/{id}` | `id` Long | — | `DadosDetalhamentoImovel` | 404 se não autorizado ou inexistente | `/imoveis/{id}` | Integrada, sem homologação real |
| `PATCH /imoveis/{id}` | `id` Long | `DadosAtualizacaoImovel` (todos opcionais; `null` = manter) | `DadosDetalhamentoImovel` | 404; 409 duplicidade de CNM, matrícula+cartório ou cadastro municipal; **não exige ADMIN** | `/imoveis/{id}/editar` | **Parcial**: não apaga campos; ADMIN não exigido (BACK-004) |
| `POST /familias/{familiaId}/imoveis` | `familiaId` UUID | `DadosCadastroImovel` (`descricao` obrigatória, `valorImovel` obrigatório) | `DadosDetalhamentoImovel` (201 no código; OpenAPI diz 200) | 403 sem ADMIN; 409 duplicidade | `/imoveis/novo` | **Bloqueada por dependência** (família) |

### Finanças — categorias

| Método e caminho | Entrada | Saída | Regras HTTP | Tela | Situação |
| --- | --- | --- | --- | --- | --- |
| `GET …/financas/categorias` | — | `DadosDetalhamentoCategoria[]` (só ativas) | 403 | `/financas/categorias`, formulários | Bloqueada por dependência (família) |
| `POST …/financas/categorias` | `nome` ≤100, `tipo` RECEITA·DESPESA | categoria (201) | 400; 409 duplicidade (inclusive desativadas) | `/financas/categorias` | Bloqueada por dependência |
| `GET …/financas/categorias/{id}` | — | categoria (também desativada) | 404 | detalhe do lançamento (nome) | Bloqueada por dependência |
| `PUT …/financas/categorias/{id}` | `nome` | categoria | 404; 409 duplicidade ou desativada | renomear | Bloqueada por dependência |
| `DELETE …/financas/categorias/{id}` | — | 204 (OpenAPI diz 200) | 404 | desativar (lógico) | Bloqueada por dependência |

### Finanças — contas

| Método e caminho | Entrada | Saída | Regras HTTP | Tela | Situação |
| --- | --- | --- | --- | --- | --- |
| `GET …/financas/contas` | — | `DadosDetalhamentoConta[]` (só ativas) | 403 | `/financas/contas`, formulários | Bloqueada por dependência |
| `POST …/financas/contas` | `nome` ≤100, `tipo` CORRENTE·POUPANCA·CARTEIRA·INVESTIMENTO·OUTRA, `saldoInicial?`, `dataSaldoInicial?` | conta (201) | 400 | `/financas/contas` | Bloqueada por dependência |

### Finanças — lançamentos, pagamento e resumo

| Método e caminho | Parâmetros | Entrada | Saída | Regras HTTP | Tela | Situação |
| --- | --- | --- | --- | --- | --- | --- |
| `GET …/financas/lancamentos` | `mes?` (AAAA-MM, competência), `imovelId?` | — | `DadosDetalhamentoLancamento[]` (máx. 500) | 403 | `/financas/lancamentos`, `/pagamentos`, painel, documentos | Bloqueada por dependência |
| `POST …/financas/lancamentos` | — | `DadosCadastroLancamento`: `contaId`, `categoriaId`, `tipo`, `descricao` ≤240, `valor` ≥0,01, `competencia`, `vencimento`, `status` PREVISTO·EFETIVADO·CANCELADO; `efetivadoEm`, `imovelId`, `observacao` opcionais | lançamento (201) | 400 (conta/categoria/imóvel inválidos, regra de `efetivadoEm`) | `/financas/lancamentos/novo` | Bloqueada por dependência |
| `GET …/financas/lancamentos/{id}` | — | — | lançamento | 404 | `/financas/lancamentos/{id}` | Bloqueada por dependência |
| `PUT …/financas/lancamentos/{id}` | — | DTO completo | lançamento | 400; 404; **aceita qualquer transição** | `/financas/lancamentos/{id}/editar` | **Parcial**: só PREVISTO é editável no frontend (BACK-002) |
| `PATCH …/financas/lancamentos/{id}/pagar` | — | `dataPagamento` (data) | lançamento | 409 se CANCELADO; **regrava a data se EFETIVADO** | diálogo em lista, detalhe e `/pagamentos` | **Parcial**: frontend só paga PREVISTO (BACK-002) |
| `GET …/financas/resumo` | — | — | `DadosResumoCompetencia[]` por competência | 403 | `/painel` (métricas, gráfico, histórico) | Bloqueada por dependência |

### Documentos

| Método e caminho | Parâmetros | Entrada | Saída | Regras HTTP | Tela | Situação |
| --- | --- | --- | --- | --- | --- | --- |
| `GET …/documentos` | — | — | `DadosDetalhamentoDocumento[]` (só ativos) | 403 | `/documentos` | Bloqueada por dependência |
| `POST …/documentos` | query: `tipoDocumento` ([A-Z][A-Z0-9_]{0,39}), `descricao` ≤255, `imovelId?`, `lancamentoId?` | multipart `arquivo` (PDF, JPEG, PNG, ≤10 MB, assinatura conferida) | documento (201) | 400 (vínculo ≠ 1, formato, tamanho); 404 vínculo de outra família | `/documentos/novo` | **Parcial**: até 4 MB pelo site (limite da Vercel); bloqueada por família |
| `GET …/documentos/{documentoId}` | — | — | documento | 404 | `/documentos/{id}` | Bloqueada por dependência |
| `PUT …/documentos/{documentoId}` | — | `tipoDocumento`, `descricao` | documento | 400; 404 | diálogo "Editar informações" | Bloqueada por dependência |
| `DELETE …/documentos/{documentoId}` | — | — | 204 (exclusão lógica) | 404 | confirmação "Excluir" | Bloqueada por dependência |
| `GET …/documentos/{documentoId}/download` | — | — | bytes, `Content-Disposition: attachment`, `no-store` | 404 | `/documentos/{id}/arquivo` (route handler em streaming) | Bloqueada por dependência · homologar arquivos > 4,5 MB na Vercel |

## Operações que o frontend precisa e o OpenAPI não tem

| Necessidade | Situação no frontend |
| --- | --- |
| `GET /familias/minhas` (descoberta de família) | Regra de escolha pronta em `src/lib/family/selecao.ts`; telas com família mostram estado de bloqueio |
| Membros e papéis da família | Autor e responsável aparecem como "Você" ou "Outro membro da família"; papel ADMIN só é conhecido pelo 403 |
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
| `/configuracoes` | nenhuma operação da API (sessão do Supabase e situação da integração) |
