# Minha Casa · Frontend

Aplicativo privado para acompanhar a compra de um imóvel, sua documentação e as finanças compartilhadas do casal.
Cada pessoa entra com a própria conta; membros ativos da mesma família consultam a visão compartilhada, e o Spring
decide autoria e acesso.

> **Situação:** login, resumo mensal e **Entrega A** (fundação dos módulos) concluídos. Imóveis, finanças, pagamentos e
> documentos já têm páginas com a situação de cada recurso. As telas de dados entram nas Entregas B a E. Veja
> [Auditoria de contratos](#auditoria-de-contratos-06112026) e [Progresso](#progresso-das-entregas).

## Stack

| Item | Versão |
| --- | --- |
| Node.js | **22.20.0** (LTS), fixado em `.nvmrc`; `engines` exige `>=22.12.0` |
| npm | 10.9 (lockfile `package-lock.json`) |
| Next.js | 16.4.5 (App Router, Turbopack, `cacheComponents` + `partialPrefetching`) |
| React | 19.3.0 |
| TypeScript | 5.x, `strict: true` |
| Estilo | Tailwind CSS 4, shadcn/ui (base Radix), Lucide |
| Tema | next-themes (claro, escuro, sistema) |
| Autenticação | Supabase Auth via `@supabase/ssr` 0.12.7 e `@supabase/supabase-js` 2.119.0 |
| Testes | Vitest 5 + Testing Library + jsdom |

O parse do JSON da API usa o texto-fonte dos números (`JSON.parse` com `context.source`), recurso do V8 disponível a
partir do Node 21. Por isso o mínimo é Node 22.

## Como rodar

### 1. Backend (Spring, somente leitura para este repositório)

Consulte o README do [meu-imovel-api](https://github.com/Wendersonjose/meu-imovel-api). Resumo:

```bash
git checkout feature/modulo-financas-casal
```

```bash
# Requer JDK 17, PostgreSQL e as variáveis DB_URL, DB_USERNAME, DB_PASSWORD e SUPABASE_URL
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

A API sobe em `http://localhost:8080`. No perfil `dev`, o OpenAPI fica em `/v3/api-docs` e o Swagger UI em
`/swagger-ui.html`. Use o **mesmo projeto Supabase** no backend e no frontend: o Spring valida o JWT (ES256,
audiência `authenticated`) com o JWKS desse projeto.

Para o resumo responder, o usuário precisa de vínculo ativo em `financas.fin_membro` com a família usada.

### 2. Frontend

```bash
nvm use            # ou instale o Node 22.20.0
npm ci
cp .env.example .env.local   # preencha com os valores do seu projeto
npm run dev
```

Abra `http://localhost:3000`. Sem sessão, qualquer rota privada leva a `/login`.

### Variáveis de ambiente

| Variável | Onde é usada | Observação |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | proxy e servidor | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | proxy e servidor | Chave **publishable**. Nunca use `service_role`/secret |
| `SPRING_API_BASE_URL` | somente servidor | Ex.: `http://localhost:8080`. Único host que recebe o `Authorization` |
| `APP_DEV_FAMILY_ID` | somente servidor | UUID da família para homologação. Aceito só em `next dev` ou com `APP_ISOLATED_ENVIRONMENT=true` |
| `APP_ISOLATED_ENVIRONMENT` | somente servidor | `true` apenas em ambiente explicitamente isolado, por exemplo `next start` local |

Sem configuração, a interface mostra um estado explícito ("Autenticação não configurada", "API não configurada",
"Família ainda não identificada") e não exibe dados.

### Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build de produção e execução |
| `npm run lint` | ESLint (`eslint-config-next`) |
| `npm run typecheck` | `next typegen` + `tsc --noEmit` |
| `npm test` | Vitest (unidade e componentes, com fixtures fictícias) |
| `npm run dev:mock` | `next dev` na porta 3100 contra **servidores simulados** (ver abaixo) |

## Auditoria de contratos (06/11/2026)

Feita em modo leitura no `meu-imovel-api`:

- A `main` remota (`c3e9482`) é o merge de `feature/modulo-financas-casal` (`bd83d09`), sem diferença de arquivos. A
  branch `fix/autorizacao-imoveis-por-familia` ainda não tem commits próprios.
- A matriz abaixo descreve o **código**. Não foi possível provar quais rotas estão publicadas no Railway: sem JWT, a
  API responde 401 a qualquer caminho, inclusive aos inexistentes. O OpenAPI fica desligado fora do perfil `dev`, e o
  preflight CORS também volta 401. Nenhuma requisição autenticada ou de escrita foi feita em produção.
- Todas as rotas exigem JWT. As rotas `/familias/{familiaId}/…` verificam vínculo ativo em `fin_membro`
  (`AutorizacaoFamiliaService`, 403 sem corpo). `/imoveis` só exige autenticação.

| Módulo | Método | Endpoint real | Entrada | Saída | Autorização | Status no frontend |
|---|---|---|---|---|---|---|
| Resumo | GET | `/familias/{familiaId}/financas/resumo` | — | `DadosResumoCompetencia[]` | JWT + vínculo | **Integrado** (precisa de família) |
| Categorias | GET · POST | `/familias/{familiaId}/financas/categorias` | `DadosCadastroCategoria { nome ≤100, tipo RECEITA ou DESPESA }` | `DadosDetalhamentoCategoria { id, nome, tipo, ativa }` | JWT + vínculo | Entrega C |
| Categorias | GET · PUT · DELETE | `…/categorias/{id}` | PUT: `DadosAtualizacaoCategoria { nome }` | detalhe · DELETE = desativa (204) | JWT + vínculo | Entrega C |
| Contas | GET · POST | `/familias/{familiaId}/financas/contas` | `DadosCadastroConta { nome, tipo, saldoInicial?, dataSaldoInicial? }` | `DadosDetalhamentoConta { id, nome, tipo, saldoInicial, dataSaldoInicial, ativa }` | JWT + vínculo | Entrega C (sem detalhe, edição ou exclusão) |
| Lançamentos | GET | `/familias/{familiaId}/financas/lancamentos?mes=AAAA-MM&imovelId=` | — | `DadosDetalhamentoLancamento[]` | JWT + vínculo | Entrega C |
| Lançamentos | POST · GET · PUT | `…/lancamentos` · `…/{id}` | `DadosCadastroLancamento { contaId, categoriaId, tipo, descricao ≤240, valor ≥0,01, competencia, vencimento, status, efetivadoEm?, imovelId?, observacao? }` | detalhe (com `autorUsuarioId`, `responsavelUsuarioId`, `criadoEm`, `atualizadoEm`) | JWT + vínculo; `efetivadoEm` obrigatório só em EFETIVADO | Entrega C |
| Pagamentos | PATCH | `…/lancamentos/{id}/pagar` | `DadosPagamentoLancamento { dataPagamento }` | detalhe | JWT + vínculo; 409 se CANCELADO | Entrega E |
| Documentos | POST (multipart) | `/familias/{familiaId}/documentos` | `arquivo`, `tipoDocumento` (`[A-Z][A-Z0-9_]{0,39}`), `descricao ≤255`, exatamente um de `imovelId` ou `lancamentoId` | `DadosDetalhamentoDocumento` | JWT + vínculo; PDF/JPG/PNG ≤10 MB, com verificação de assinatura | **Bloqueado** (payload Vercel e CORS) |
| Documentos | GET · GET · PUT · DELETE | `…/documentos` · `…/{documentoId}` | PUT: `DadosAtualizacaoDocumento { tipoDocumento, descricao }` | metadados · DELETE lógico (204) | JWT + vínculo | Entrega E |
| Documentos | GET | `…/documentos/{documentoId}/download` | — | bytes, `Content-Disposition: attachment`, `no-store` | JWT + vínculo | Entrega E (via servidor Next) |
| Imóveis | GET · GET | `/imoveis` · `/imoveis/{id}` | — | `DadosDetalhamentoImovel` (id Long, dados cartoriais, valores, datas, `createdAt`/`updatedAt`) | **Somente JWT; consulta global** | **Bloqueado** para dados reais |
| Imóveis | POST · PATCH | `/imoveis` · `/imoveis/{id}` | `DadosCadastroImovel { descricao*, valorImovel*, … }` · `DadosAtualizacaoImovel` (parcial) | detalhe · 409 em CNM ou matrícula+cartório duplicados | Somente JWT | Entrega B, sem consultas globais em produção |
| Famílias e membros | — | inexistente | — | — | — | **Bloqueado** (em desenvolvimento no backend) |
| Orçamentos | — | inexistente (há tabela `fin_orcamento` e view) | — | — | — | **Bloqueado** |
| Transferências | — | inexistente (há tabela `fin_transferencia`) | — | — | — | **Bloqueado** |
| Saldo atual de contas | — | inexistente (só `saldoInicial`) | — | — | — | **Bloqueado** |

Erros: `TratadorDeErros` devolve `{ status, mensagem, erros[{campo, mensagem}] }` em validação e `{ mensagem }` em
imóvel duplicado ou inexistente. Os `ResponseStatusException` (por exemplo, 400/404/409 em lançamentos e documentos)
saem **sem mensagem**, por causa de `include-message=never`. O frontend trata todos esses formatos.

## Progresso das entregas

| Entrega | Escopo | Situação |
|---|---|---|
| Etapa 1 | Login, sessão, resumo mensal | Concluída |
| Login | Mostrar/ocultar senha | Concluída (na `main`) |
| **A** | Navegação dos seis módulos, layouts, estados de vazio, erro, carregamento e bloqueio, componentes reutilizáveis, contexto de família | **Concluída nesta branch** |
| B | Imóveis: formulários de cadastro e edição sem consultas globais em produção | Aguardando autorização |
| C | Categorias, contas e lançamentos (com filtros e confirmação de desativação) | Aguardando autorização |
| D | Dashboard: gráficos e comparação entre competências com dados do resumo | Aguardando autorização |
| E | Pagamentos (`/pagar`), agenda de vencimentos, documentos (metadados, download e exclusão lógica) | Aguardando autorização |

Todas as telas com escopo de família passam por `requireFamilyScope`. Sem o endpoint de descoberta, a produção mostra
"Família ainda não identificada" e não consulta dados.

## Contrato da API (resumo mensal)

Fonte: código do backend, **branch `feature/modulo-financas-casal`, commit
`b5a7abf64032edd970a372cebae45a383d98e555`** (igual ao remoto em 05/11/2026). A cópia local tinha alterações não
enviadas em documentos (`DocumentoController`, `DocumentoService`, `DocumentoRepository`,
`DadosAtualizacaoDocumento` e `V7__add_exclusao_logica_documento.sql`). Elas foram lidas sem descarte e **não**
são usadas nesta etapa. O OpenAPI em execução não foi consultado porque o backend não estava rodando.

Endpoint usado na etapa 1:

```
GET {SPRING_API_BASE_URL}/familias/{familiaId}/financas/resumo
Authorization: Bearer <access_token do Supabase>
→ 200 [ { familiaId, mesReferencia: "AAAA-MM-01", receitasEfetivadas, despesasEfetivadas,
          receitasPrevistas, despesasPrevistas } ]   (ordem decrescente, sem parâmetro de mês)
→ 401 sem corpo (JWT ausente/inválido) · 403 sem corpo (sem vínculo ativo) · 400 (UUID inválido)
```

Origem: `ResumoCompetenciaController`, `DadosResumoCompetencia`, `ResumoCompetenciaService`,
`ResumoCompetenciaRepository` (view `financas.fin_vw_resumo_competencia`, V5), `SecurityConfig`,
`AutorizacaoFamiliaService` e `TratadorDeErros`. As rotas antigas `/api/financas/**` do documento de integração
**não** são usadas.

Regras aplicadas na interface:

- A competência é escolhida no frontend (`?competencia=AAAA-MM`) sobre a lista devolvida.
- Previstos e efetivados aparecem separados. A diferença do mês é rotulada como "Diferença da competência" e
  avisa que não é saldo bancário.
- Competência sem item na resposta mostra "Sem movimentações", nunca R$ 0,00. Valor `null` aparece como "Não informado".
- Valores em centavos `bigint`, sem ponto flutuante. A formatação BRL usa a string decimal exata.
- `LocalDate` é tratado como data civil (`AAAA-MM-DD`), sem conversão para instante UTC. O mês corrente é
  calculado no fuso `America/Sao_Paulo`.

## Arquitetura

```
src/
  proxy.ts                         Renovação da sessão Supabase e proteção de rotas
  app/
    layout.tsx                     Tema, fontes, metadados (pt-BR, noindex)
    login/page.tsx                 Login (Server Action), aviso de sessão expirada
    (app)/layout.tsx               Sidebar (desktop), cabeçalho, menu mobile, link "pular para o conteúdo"
    (app)/painel/page.tsx          Resumo mensal (Suspense + streaming)
    (app)/{imoveis,financas,pagamentos,documentos}/page.tsx   Páginas de módulo (situação dos recursos)
    (app)/configuracoes/page.tsx   Tema, conta e situação da integração
  components/
    layout/                        Sidebar, cabeçalho, navegação (derivada do catálogo), PageHeader
    theme/                         Provider, alternância e seletor de tema
    feedback/                      StatusPanel, ApiErrorState, ConfigState, ConfirmDialog, Notice
    forms/form-field.tsx           Rótulo, dica, erro e aria-* para campos
    ui/                            Componentes shadcn/ui
  features/
    auth/                          Server Actions entrar/sair, formulário, menu do usuário, ação de sessão expirada
    familia/                       requireFamilyScope (sessão → API → família) e estado de família indisponível
    modulos/                       Catálogo de módulos e recursos (fonte única da auditoria), páginas de módulo
    configuracoes/                 Situação da conta e da integração
    resumo/                        Cliente do endpoint, parse do contrato, seleção e componentes
  lib/
    family/context.ts              Ponto único de resolução da família (troca para a API quando existir)
    api/spring-client.ts           fetch server-side: no-store, sem cookies, sem seguir redirect
    api/errors.ts                  400/401/403/404/409/413/5xx/rede, erros[] por campo, Problem Details
    api/json.ts                    JSON com números preservados como texto
    auth/session.ts                getClaims() → getSession() (token só após validação)
    auth/redirect.ts               Retorno seguro para rotas internas
    supabase/                      Clientes SSR (servidor e proxy)
    money.ts · dates.ts · env.ts
scripts/
  mock-servers.mjs · dev-mock.mjs  Servidores SIMULADOS para checagem local
```

### Sessão e segurança

- O proxy chama `getClaims()` a cada requisição, renova cookies quando necessário, repassa os cabeçalhos anti-cache
  do `@supabase/ssr` e redireciona visitantes para `/login?next=…`. Com cookie de sessão inválido, adiciona
  `motivo=sessao-expirada`.
- Cada página privada valida a sessão de novo no servidor (`requireAccessToken`) antes de buscar dados.
- O token só sai do servidor Next.js para `SPRING_API_BASE_URL`, no cabeçalho `Authorization`. Nenhum cookie é
  reenviado ao Spring, e o token não chega a Client Components nem aos logs.
- Login e logout são Server Actions, com verificação de origem do próprio Next.js. Não há Route Handler nem proxy aberto.
- O retorno após login aceita apenas caminhos internos. URLs absolutas, `//host`, barras invertidas e `/login` são rejeitados.
- O localStorage guarda só a preferência de tema (`minha-casa-tema`).
- 401 leva a "sessão expirada" com novo login. 403 mostra "sem acesso a esta família" e mantém o usuário logado.

## Checagem simulada × integração executada

| Tipo | O que cobre | Como rodar |
| --- | --- | --- |
| **Testes automatizados** (fixtures) | Centavos, datas civis, redirect seguro, env, cliente HTTP (headers, no-store, 204, 400 com `erros[]`, Problem Details, 401/403/404/409/413/5xx, rede, redirect), parse do resumo, estados da interface | `npm test` |
| **Checagem simulada** (`npm run dev:mock`) | Fluxo no navegador contra Supabase Auth e Spring **falsos** em `127.0.0.1` (JWT ES256 próprio, dados fictícios) | `npm run dev:mock` → `http://localhost:3100` |
| **Integração executada** | Supabase e Spring reais com usuário autorizado | **Ainda não executada**: faltam credenciais do projeto Supabase, banco e um usuário com vínculo em `fin_membro` |

Usuários do modo simulado (senha `senha-ficticia-123`, válidos apenas nos servidores simulados):

| E-mail | Cenário |
| --- | --- |
| `casal@minhacasa.test` | 200 com competências 2026-11, 2026-10 e 2026-08 (2026-09 fica vazia) |
| `sem-vinculo@minhacasa.test` | 403, sem vínculo com a família |
| `falha@minhacasa.test` | 500, backend com erro |
| `rede@minhacasa.test` | conexão encerrada (falha de rede) |
| `expira@minhacasa.test` | token expira em 20 s e o refresh é recusado (sessão expirada) |

### Roteiro de teste local

1. `npm run dev:mock` e abra `http://localhost:3100/painel?competencia=2026-10` sem sessão. Você deve cair em `/login?next=…`.
2. Entre com `casal@…` só pelo teclado (Tab/Enter). Deve voltar para outubro de 2026 com as 4 métricas e o histórico.
3. Use ← e → e o seletor de competência. Em setembro de 2026 aparece "Sem movimentações", sem R$ 0,00.
4. Troque o tema (botão de tema → setas → Enter) e recarregue. A preferência deve continuar aplicada.
5. Reduza a janela para ~375 px. O menu ☰ abre um painel, Esc fecha e o foco volta ao botão.
6. Saia e entre com `sem-vinculo@…`, `falha@…` e `rede@…`. Cada um deve mostrar o próprio estado de erro.
7. Entre com `expira@…`, espere 20 s e recarregue. Deve aparecer "Sua sessão expirou", mantendo o retorno.
8. Abra `/login?next=https://exemplo.invalid`. Depois do login, o destino deve ser `/painel`.

Para a integração real, troque `.env.local` pelos valores do projeto e use `npm run dev`. Repita os passos 1 a 4
com um usuário vinculado e o passo 6 com um usuário sem vínculo.

## Bloqueios que dependem do Spring

| # | Bloqueio | Evidência | Impacto |
| --- | --- | --- | --- |
| 1 | Não existe endpoint de descoberta das famílias do usuário | Reconfirmado em 06/11/2026 em `bd83d09` (`feature/modulo-financas-casal`, igual à `main` do backend): nenhum controller expõe famílias ou membros, apenas `/familias/{familiaId}/…` | O frontend depende de `APP_DEV_FAMILY_ID`, aceito só em dev ou ambiente isolado. Em produção as telas mostram "Família ainda não identificada" (ver proposta abaixo) |
| 2 | `/imoveis` sem escopo por família | `ImovelService` usa `repository.findAll()` (linha 33) e `findById` (linha 37) | Etapa 4 com dados reais bloqueada. O frontend não chama `/imoveis` |
| 3 | Sem configuração CORS | `SecurityConfig` não define `.cors(...)` | Upload direto do navegador (etapa 5, 10 MB > 4,5 MB da Vercel Function) indisponível |
| 4 | Documentos: envio de 10 MB | Listagem, detalhe, edição, exclusão lógica e download foram publicados em `bd83d09` (e estão na `main`). O `POST` multipart exige até 12 MB por requisição | O envio pela Vercel Function (4,5 MB) fica indisponível. O restante entra na Entrega E |
| 5 | Sem dados de membros para exibir autoria (`nome_exibicao`) | Nenhum endpoint de membros | Etapa 3 mostrará autoria apenas quando houver contrato |
| 6 | 401 e 403 sem corpo, e 400 de conversão sem `mensagem` | `include-message=never`. `TratadorDeErros` cobre só validação e imóvel | Não bloqueia: o frontend já trata respostas sem corpo |
| 7 | BigDecimal serializado como número JSON | `DadosResumoCompetencia` usa `BigDecimal` com o Jackson padrão | Não bloqueia: o frontend preserva o texto-fonte. Serializar como string tornaria o contrato mais robusto |

### Proposta de contrato: descoberta de famílias (NÃO implementada)

> Proposta para o backend. Não existe no Spring e o frontend **não** a consome. O frontend só será integrado
> depois que o contrato real for publicado e confirmado.

O que o código atual mostra:

- `fin_membro.usuario_id` guarda o `sub` (UUID) do JWT do Supabase, sem FK para `auth.users` (comentário em `V4`).
- `UsuarioAutenticado.obterUsuarioId()` lê o `sub` do `JwtAuthenticationToken` validado.
- `MembroFamiliaRepository.existeVinculoAtivo` filtra por `ativo = TRUE`. Existe o índice `idx_fin_membro_usuario` (`WHERE ativo = true`).
- Nenhuma migration nova é necessária: as tabelas `fin_familia` e `fin_membro` já bastam.

Contrato sugerido:

```
GET /familias/minhas
Authorization: Bearer <JWT>          (usuário vem só do sub validado; sem parâmetro de usuário)
→ 200 [ { "id": "<uuid>", "nome": "<fin_familia.nome>", "papel": "ADMIN" | "MEMBRO" } ]
       somente vínculos com ativo = TRUE, ordenados por nome
→ 200 []                             usuário autenticado sem vínculo (não cria família)
→ 401 sem corpo                      JWT ausente ou inválido
```

Camadas sugeridas: `FamiliaController` → `FamiliaService` (usa `UsuarioAutenticado`) → consulta em
`MembroFamiliaRepository` com `JOIN fin_familia`, devolvendo um record `DadosFamiliaMembro`. Testes: sem JWT,
JWT inválido, sem vínculo, uma família, várias famílias, vínculo inativo e famílias de terceiros ausentes.

Comportamento planejado no frontend, quando o contrato existir:

- Lista vazia: mostrar "sem família vinculada".
- Uma família: selecionar automaticamente.
- Várias famílias: mostrar um seletor.
- O resumo continua chamando `/familias/{id}/financas/resumo`, e o Spring continua validando o vínculo em cada requisição.

## Licença

Veja [LICENSE](LICENSE).
