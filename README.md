# Minha Casa · Frontend

Aplicativo privado para acompanhar a compra de um imóvel, sua documentação e as finanças compartilhadas do casal.
Cada pessoa entra com a própria conta; membros ativos da mesma família consultam a visão compartilhada, e o Spring
decide autoria e acesso.

> **Situação:** todos os módulos com contrato publicado estão implementados e a **família agora é descoberta pela
> API** (`GET /familias/minhas`): uma família é selecionada automaticamente, várias pedem escolha e nenhuma mostra
> estado vazio. Fluxos testados com API simulada; contra o Railway só foi confirmado o 401 sem token. Homologação
> autenticada: [`docs/CHECKLIST_HOMOLOGACAO.md`](docs/CHECKLIST_HOMOLOGACAO.md). Contratos e pendências:
> [`docs/INVENTARIO_SWAGGER_FRONTEND.md`](docs/INVENTARIO_SWAGGER_FRONTEND.md) e
> [`docs/PENDENCIAS_INTEGRACAO_BACKEND.md`](docs/PENDENCIAS_INTEGRACAO_BACKEND.md).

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
| Formulários | React Hook Form 7.91 + Zod 4.6 (`@hookform/resolvers` 7), schemas compartilhados com as Server Actions |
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

## Auditoria de contratos (10/11/2026)

Feita em modo leitura no backend (`Wendersonjose/my_house_api`, diretório local `meu-imovel-api`), por um clone
somente leitura da `main` em `994ab47` (merge de `fix/autorizacao-imoveis-por-familia`, `a541b94`). Nenhum arquivo,
branch ou commit do backend foi criado ou alterado.

- Desde a auditoria anterior (`c3e9482`), mudaram apenas os imóveis: consultas autorizadas por usuário
  (`findAllAutorizados`/`findByIdAutorizado`), cadastro em `POST /familias/{familiaId}/imoveis` com papel ADMIN
  (`verificarAdministrador`) e vínculo em `fin_imovel_familia`. Controllers, DTOs e services financeiros não mudaram.
- `GET /familias/minhas` **publicado em 11/11/2026** e integrado (ver [Descoberta de família](#descoberta-de-família)).
- A matriz abaixo descreve o **código**. Não foi possível provar quais rotas estão publicadas no Railway: sem JWT, a
  API responde 401 a qualquer caminho, inclusive aos inexistentes. O OpenAPI fica desligado fora do perfil `dev`, e o
  preflight CORS também volta 401. Nenhuma requisição autenticada ou de escrita foi feita em produção.
- Todas as rotas exigem JWT. As rotas `/familias/{familiaId}/…` verificam vínculo ativo em `fin_membro`
  (`AutorizacaoFamiliaService`, 403 sem corpo). `GET /imoveis` filtra pelos vínculos ativos do usuário do JWT.

| Módulo | Método | Endpoint real | Entrada | Saída | Autorização | Status no frontend |
|---|---|---|---|---|---|---|
| Resumo | GET | `/familias/{familiaId}/financas/resumo` | — | `DadosResumoCompetencia[]` | JWT + vínculo | **Integrado** (precisa de família) |
| Categorias | GET · POST | `/familias/{familiaId}/financas/categorias` | `DadosCadastroCategoria { nome ≤100, tipo RECEITA ou DESPESA }` | `DadosDetalhamentoCategoria { id, nome, tipo, ativa }` | JWT + vínculo | **Integrado** |
| Categorias | GET · PUT · DELETE | `…/categorias/{id}` | PUT: `DadosAtualizacaoCategoria { nome }` | detalhe · DELETE = desativa (204) | JWT + vínculo; nome duplicado (inclusive inativa) → 409 | **Integrado** |
| Contas | GET · POST | `/familias/{familiaId}/financas/contas` | `DadosCadastroConta { nome, tipo, saldoInicial?, dataSaldoInicial? }` | `DadosDetalhamentoConta { id, nome, tipo, saldoInicial, dataSaldoInicial, ativa }` | JWT + vínculo; titular = autor (não vem no DTO) | **Integrado** (sem detalhe, edição ou exclusão no contrato) |
| Lançamentos | GET | `/familias/{familiaId}/financas/lancamentos?mes=AAAA-MM&imovelId=` | — | `DadosDetalhamentoLancamento[]` (no máximo 500, sem paginação) | JWT + vínculo | **Integrado** |
| Lançamentos | POST · GET · PUT | `…/lancamentos` · `…/{id}` | `DadosCadastroLancamento { contaId, categoriaId, tipo, descricao ≤240, valor ≥0,01, competencia, vencimento, status, efetivadoEm?, imovelId?, observacao? }` | detalhe (com `autorUsuarioId`, `responsavelUsuarioId`, `criadoEm`, `atualizadoEm`) | JWT + vínculo; `efetivadoEm` obrigatório só em EFETIVADO | **Integrado** |
| Pagamentos | PATCH | `…/lancamentos/{id}/pagar` | `DadosPagamentoLancamento { dataPagamento }` | detalhe | JWT + vínculo; 409 se CANCELADO | **Integrado**: confirmação com data, só para PREVISTO |
| Documentos | POST (multipart) | `/familias/{familiaId}/documentos` | `arquivo`, `tipoDocumento` (`[A-Z][A-Z0-9_]{0,39}`), `descricao ≤255`, exatamente um de `imovelId` ou `lancamentoId` | `DadosDetalhamentoDocumento` | JWT + vínculo; PDF/JPG/PNG ≤10 MB, com verificação de assinatura | **Bloqueado** (payload Vercel e CORS) |
| Documentos | GET · GET · PUT · DELETE | `…/documentos` · `…/{documentoId}` | PUT: `DadosAtualizacaoDocumento { tipoDocumento, descricao }` | metadados · DELETE lógico (204) | JWT + vínculo | **Integrado**: `/documentos`, `/documentos/{id}` |
| Documentos | GET | `…/documentos/{documentoId}/download` | — | bytes, `Content-Disposition: attachment`, `no-store` | JWT + vínculo | **Integrado** via servidor Next (`/documentos/{id}/arquivo`) |
| Imóveis | GET · GET | `/imoveis` · `/imoveis/{id}` | — | `DadosDetalhamentoImovel` (id Long, sem `familiaId`) | JWT; apenas imóveis de famílias em que o usuário é membro ativo | Consulta usada só no filtro e no campo de imóvel dos lançamentos; telas na Entrega B |
| Imóveis | POST | `/familias/{familiaId}/imoveis` | `DadosCadastroImovel { descricao*, valorImovel*, … }` | detalhe · 409 em CNM ou matrícula+cartório duplicados | JWT + papel ADMIN ativo (403 sem corpo) | Entrega B |
| Imóveis | PATCH | `/imoveis/{id}` | `DadosAtualizacaoImovel` (parcial) | detalhe | JWT; imóvel autorizado ao usuário | Entrega B |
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
| A | Navegação dos seis módulos, layouts, estados de vazio, erro, carregamento e bloqueio, componentes reutilizáveis, contexto de família | Concluída (na `main`) |
| C | Gestão financeira: categorias, contas, lançamentos, filtros, registro de pagamento | Concluída (na `main`, PR #4) |
| B | Imóveis: listagem e detalhe autorizados, busca local, cadastro na família (ADMIN), atualização parcial | Concluída na branch `feat/conclusao-modulos-swagger` |
| D | Painel: evolução mensal (gráfico), próximos vencimentos, histórico por competência | Concluída na branch `feat/conclusao-modulos-swagger` |
| E | Pagamentos (vencidos, a vencer, histórico) e documentos (envio, download, edição e exclusão lógica) | Concluída na branch `feat/conclusao-modulos-swagger` |
| F | Manutenções: indicadores, tabela, Kanban, cadastro, edição e mudança de situação | Concluída (na `main`, PR #7) |
| G | Cotações de manutenções: fornecedores, itens, seleção múltipla, comparação | Concluída na branch `feat/modulo-cotacoes` |

Todas as telas com escopo de família passam por `requireFamilyScope` (páginas) ou `resolveFamilyAccess` (Server
Actions), que resolvem a família com `GET /familias/minhas`. Sem família selecionada, nada é consultado nem alterado.

### Imóveis, pagamentos, documentos e painel

| Rota | O que faz | Endpoints |
| --- | --- | --- |
| `/imoveis` | Cartões com valor, entrada, financiado e áreas; busca e UF aplicadas à lista carregada | `GET /imoveis` |
| `/imoveis/{id}` | Aquisição (com proporção entrada/financiado), endereço, dados cartoriais, áreas; atalhos para lançamentos e documentos | `GET /imoveis/{id}` |
| `/imoveis/novo` | Cadastro completo na família atual (ADMIN; 403 e 409 explicados) | `POST /familias/{f}/imoveis` |
| `/imoveis/{id}/editar` | Envia só os campos alterados; avisa que a API não apaga campos e que ADMIN ainda não é exigido | `PATCH /imoveis/{id}` |
| `/pagamentos` | Vencidos, a vencer e histórico de efetivados; competência (API) e situação (local); totais por tipo; pagamento com confirmação | `GET …/lancamentos`, `PATCH …/pagar` |
| `/documentos` | Lista com vínculo (imóvel ou lançamento), formato e tamanho; filtros locais | `GET …/documentos` |
| `/documentos/novo` | Envio multipart (PDF, JPG, PNG até 4 MB pelo site) com exatamente um vínculo | `POST …/documentos` |
| `/documentos/{id}` | Detalhe, edição de tipo e descrição, exclusão lógica com confirmação | `GET·PUT·DELETE …/documentos/{id}` |
| `/documentos/{id}/arquivo` | Download autenticado em streaming (só PDF/JPEG/PNG, anexo, sem cache) | `GET …/documentos/{id}/download` |
| `/painel` | Métricas da competência, evolução mensal, próximos vencimentos, histórico | `GET …/resumo`, `GET …/lancamentos` |

**Envio de documentos e Vercel:** o arquivo passa pelo servidor do site (Server Action) antes de chegar ao Spring.
Uma Vercel Function aceita no máximo 4,5 MB no corpo da requisição, então o site limita o arquivo a 4 MB (validado no
navegador e na Server Action) e configura `serverActions.bodySizeLimit = "4.5mb"`. O envelope multipart medido no
pior caso tem ~1,3 KB. Arquivos entre 4 MB e 10 MB (limite da API) dependem de um upload assinado no backend.

### Manutenções

| Rota | O que faz | Endpoints (publicados na `main` do backend) |
| --- | --- | --- |
| `/manutencoes` | Indicadores (total, por situação, urgentes e atrasadas em aberto, estimado em aberto), filtros e ordenação locais, tabela no desktop, cartões no celular e Kanban por situação | `GET …/manutencoes` |
| `/manutencoes/nova` | Cadastro (status inicial Planejada, prioridade padrão Média); imóveis só da família atual | `POST …/manutencoes` |
| `/manutencoes/{id}` | Identificação, planejamento, marcos de início e conclusão registrados pela API, ações permitidas para a situação | `GET …/{id}`, `PATCH …/{id}/{cotacao,aguardar,iniciar,concluir,cancelar}` |
| `/manutencoes/{id}/editar` | Edição com PUT completo; bloqueada para concluídas e canceladas | `PUT …/{id}` |
| `/painel` | Em execução, urgentes, atrasadas e próximas manutenções | `GET …/manutencoes` |

- Só as transições permitidas pelo backend aparecem; concluir e cancelar pedem confirmação; a tela só muda depois
  da resposta da API. Não há arrastar e soltar no Kanban.
- **409:** nada é repetido automaticamente. Na edição, o registro é relido, a versão do servidor aparece ao lado e o
  texto digitado é mantido para uma nova tentativa consciente. A API não expõe a versão, então um formulário antigo
  ainda pode sobrescrever alterações posteriores (pendência no backend).
- "Atrasada": data prevista anterior a hoje (Brasília) e não concluída nem cancelada. "Estimado em aberto" soma
  estimativas das manutenções abertas; não é valor pago.
- Fornecedores e cotações estão na seção abaixo. Materiais, despesas vinculadas, fotos, recorrência e garantias
  **não** foram implementados: não há contratos no backend.

### Cotações

O detalhe da manutenção tem duas abas: **Detalhes** e **Cotações**. Contratos conferidos na `main` do backend
(`6585d02`, Flyway V10/V11) e no Swagger publicado em 14/12/2026.

| Rota | O que faz | Endpoints |
| --- | --- | --- |
| `/manutencoes/{id}/cotacoes` | Indicadores (cotações, selecionadas, total selecionado, estimado e diferença), filtros por fornecedor e seleção, ordenação por data, fornecedor e valor (na página), lista em cartões no celular e tabela no desktop, seleção independente por cotação, escolha de 2 a 4 propostas para comparar | `GET …/manutencoes/{id}`, `GET …/cotacoes`, `PUT …/cotacoes/{c}/selecionar`, `PUT …/cotacoes/{c}/desmarcar` |
| `/manutencoes/{id}/cotacoes/nova` | Fornecedor, número do orçamento, data e observações; botão "Novo fornecedor" (cadastro rápido); o total não é digitado | `GET·POST /familias/{f}/fornecedores`, `POST …/cotacoes` |
| `/manutencoes/{id}/cotacoes/{c}` | Dados gerais, total da API, seleção, tabela de itens com adicionar, editar e excluir (com confirmação) | `GET …/cotacoes/{c}`, `POST …/itens`, `PUT·DELETE …/itens/{item}`, seleção |
| `/manutencoes/{id}/cotacoes/{c}/editar` | Número, data e observações; o fornecedor não muda (o PUT da API não aceita) | `PUT …/cotacoes/{c}` |
| `/manutencoes/{id}/cotacoes/comparar?c=…` | Propostas lado a lado: data, seleção, total, observações e itens | `GET …/cotacoes/{c}` (uma consulta por cotação) |

- **Seleção múltipla:** cada cotação tem seu próprio botão (com `aria-pressed`); marcar uma não desmarca as outras.
  Selecionar não muda a situação da manutenção, não cria lançamento financeiro e não significa pagamento ou contrato.
- **Regras do backend espelhadas:** cotação sem itens não pode ser selecionada (no detalhe o botão fica desativado;
  na lista, a API não informa os itens e o 409 é explicado); o último item de uma cotação selecionada não pode ser
  excluído; manutenção concluída ou cancelada deixa tudo somente leitura. Não existe exclusão de cotação inteira.
- **Valores:** quantidade com até 3 casas e valores com 2 casas, sempre em inteiros (`bigint`) e enviados como
  número JSON exato. O formulário mostra uma prévia do subtotal (`ROUND(q × v, 2)`, como a coluna gerada do banco),
  mas o subtotal e o total exibidos são os devolvidos pela API.
- **Cadastro em etapas:** a cotação é criada primeiro; cada item é uma requisição separada com resultado próprio.
  Nada simula uma transação entre várias requisições.
- **Comparação:** itens com descrição e unidade idênticas (ignorando maiúsculas e espaços) ficam na mesma linha, mas
  a diferença de valor unitário ("Menor valor unitário", com texto e ícone) só é calculada entre propostas com a
  **mesma marca**. Item sem marca só se compara com outro sem marca; marcas diferentes aparecem lado a lado com o
  aviso "marcas diferentes, sem comparação de valor". Nomes parecidos não são considerados equivalentes, e a tela
  nunca indica uma "melhor proposta".
- **409 sem mensagem:** a API responde 409 sem texto. A Server Action consulta a manutenção de novo e, quando é o
  caso, a cotação: só afirma "manutenção encerrada", "cotação sem itens" ou "último item de cotação selecionada" se o
  estado atual confirmar. Se a consulta falhar ou nada confirmar (alteração simultânea, motivo desconhecido), a
  mensagem diz apenas que a API recusou por conflito, que a operação não foi feita e que é preciso atualizar a página.
- **Respostas conferidas:** toda resposta sobre uma cotação precisa trazer o mesmo `id` pedido, a mesma família e a
  mesma manutenção, ids de item sem repetição e, ao editar ou excluir um item, o item presente ou ausente conforme a
  operação. Fora disso a resposta é descartada como inválida (nada parcial na tela). O `id` de uma cotação nova é
  conferido como UUID antes de montar o link do detalhe.
- **Limite de observações:** a API guarda `observacao` de cotação e de fornecedor como `TEXT`, sem limite no DTO. O
  site adota **5.000 caracteres** (validado no navegador e de novo na Server Action, contados depois de remover
  espaços das pontas) e avisa no campo. Registros já existentes com texto maior são exibidos inteiros, mas precisam
  ser encurtados para salvar uma edição pelo site.
- **Fornecedores:** cadastro rápido no formulário de cotação. A API não tem edição nem exclusão de fornecedor.

### Gestão financeira

| Rota | O que faz | Endpoints |
| --- | --- | --- |
| `/financas` | Visão geral e situação dos recursos | — |
| `/financas/categorias` | Lista ativas por tipo; cria; renomeia (diálogo); desativa com confirmação | `GET·POST …/categorias`, `PUT·DELETE …/categorias/{id}` |
| `/financas/contas` | Lista ativas (saldo **inicial**, não saldo atual); cria | `GET·POST …/contas` |
| `/financas/lancamentos` | Lista com filtros: competência e imóvel **na API**; tipo, situação, conta e categoria **nesta página**; destaca vencidos | `GET …/lancamentos?mes=&imovelId=`, `GET /imoveis` |
| `/financas/lancamentos/novo` | Formulário completo; pede contas e categorias antes | `POST …/lancamentos` |
| `/financas/lancamentos/{id}` | Detalhe: competência, vencimento, efetivação, autoria e auditoria | `GET …/lancamentos/{id}`, `GET …/categorias/{id}`, `GET …/contas` |
| `/financas/lancamentos/{id}/editar` | Edição pelo DTO completo (PUT) | `GET·PUT …/lancamentos/{id}` |

Regras aplicadas:

- Formulários com React Hook Form e o **mesmo schema Zod** no cliente e na Server Action. O servidor resolve sessão e
  família; o navegador nunca informa a família. Mensagens da API e `erros[].campo` voltam para os campos.
- Valores digitados como `1.234,56` viram centavos `bigint` e são enviados ao Spring com o texto decimal exato
  (`JSON.rawJSON`), sem ponto flutuante. Competência vai como `AAAA-MM-01`, e datas como `AAAA-MM-DD`.
- A categoria do lançamento é filtrada pelo tipo, e trocar o tipo limpa a categoria incompatível. A data de pagamento só
  aparece em EFETIVADO e é rotulada como registro informado, não como confirmação bancária.
- **Só lançamento PREVISTO pode ser editado ou pago.** EFETIVADO não é editado (correções dependem de ajuste ou
  estorno, ainda inexistentes) e CANCELADO é definitivo (não é reativado nem pago). A regra vale na interface **e**
  nas Server Actions, que consultam a situação atual antes do `PUT` e do `PATCH /pagar`. A API ainda **não** aplica
  tudo isso: o `PUT` aceita qualquer transição e o `/pagar` regrava a data de um lançamento já pago (BACK-002 em
  `docs/AUDITORIA_BACKEND_PENDENCIAS.md`). A proteção só fica completa quando o backend aplicar a mesma regra.
- Registrar pagamento abre uma confirmação com descrição, valor, vencimento e data do pagamento (até hoje, horário
  de Brasília). Significa marcar o lançamento como efetivado; não é transferência bancária. Recusas da API (409, 400)
  aparecem no diálogo e nada é exibido como sucesso.
- A desativação de categoria é tratada como **lógica** (sem reativação na API) e exige confirmação. Não existe DELETE de
  lançamento: o cancelamento é feito pela situação CANCELADO.
- Autor e responsável aparecem como "Você" ou "Outro membro da família", porque a API só devolve UUIDs.
- Envio duplicado: além do botão desabilitado durante o envio, uma trava síncrona (`useSubmitLock`) impede que um
  segundo clique, antes da nova renderização, dispare outra requisição. O mesmo vale para a confirmação de desativação.
- A data do saldo inicial em branco é enviada como **hoje no horário de Brasília**: o backend usaria `LocalDate.now()`
  no fuso do servidor (BACK-008).
- Antes da hidratação, os formulários ficam com envio desabilitado e `method="post"`: um envio antecipado nunca põe
  valores na URL. Na edição, o HTML do servidor já chega preenchido.
- 401 oferece novo login, e 403 informa a falta de acesso sem encerrar a sessão. 400/404/409 sem corpo recebem mensagens
  explicativas por operação.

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
    (app)/imoveis/…                Lista, detalhe, cadastro e edição de imóveis
    (app)/financas/…               Categorias, contas e lançamentos
    (app)/pagamentos/page.tsx      Agenda de vencimentos e histórico de efetivados
    (app)/documentos/…             Lista, envio, detalhe e download autenticado (route handler)
    (app)/configuracoes/page.tsx   Tema, conta e situação da integração
  components/
    layout/                        Sidebar, cabeçalho, navegação (derivada do catálogo), PageHeader
    theme/                         Provider, alternância e seletor de tema
    feedback/                      StatusPanel, ApiErrorState, ConfigState, ConfirmDialog, Notice, ActionNotice
    forms/                         FormField, erros do servidor no RHF, estilo de select, useHydrated
    ui/                            Componentes shadcn/ui
  features/
    auth/                          Server Actions entrar/sair, formulário, menu do usuário, ação de sessão expirada
    familia/                       resolveFamilyAccess (núcleo), requireFamilyScope (páginas), estado indisponível
    financas/                      Tipos/DTOs, parse, schemas Zod, API server-side, Server Actions, telas
    modulos/                       Catálogo de módulos e recursos (fonte única da auditoria), páginas de módulo
    configuracoes/                 Situação da conta e da integração
    resumo/                        Cliente do endpoint, parse do contrato, seleção e componentes
  lib/
    family/context.ts              Ponto único de resolução da família (troca para a API quando existir)
    api/spring-client.ts           fetch server-side: no-store, sem cookies, sem seguir redirect
    api/errors.ts                  400/401/403/404/409/413/5xx/rede, erros[] por campo, Problem Details
    api/dto.ts                     Leitores tipados de DTO (UUID, enum, decimal, LocalDate, Instant, Long)
    actions/result.ts              Resultado padrão das Server Actions (sem tokens nem corpo bruto)
    api/json.ts                    JSON com números preservados como texto
    auth/session.ts                getClaims() → getSession() (token só após validação)
    auth/redirect.ts               Retorno seguro para rotas internas
    supabase/                      Clientes SSR (servidor e proxy)
    money.ts · dates.ts · env.ts
scripts/
  mock-servers.mjs · mock-financas.mjs · dev-mock.mjs  Servidores SIMULADOS para checagem local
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

## Integração real de lançamentos (11/11/2026)

Contratos conferidos no OpenAPI publicado (`/v3/api-docs` do Railway, 23 operações):

| Recurso | Operações publicadas | Situação no frontend |
| --- | --- | --- |
| Famílias | `GET /familias/minhas` (publicado depois desta seção) | Integrado: ver [Descoberta de família](#descoberta-de-família) |
| Categorias | `GET·POST …/categorias`, `GET·PUT·DELETE …/{id}` | Integrado |
| Contas | `GET·POST …/contas` | Integrado |
| Lançamentos | `GET·POST …/lancamentos` (`mes`, `imovelId`), `GET·PUT …/{id}` | Integrado |
| Pagamento | `PATCH …/lancamentos/{id}/pagar` (`dataPagamento`) | Integrado |
| Imóveis | `GET /imoveis`, `GET·PATCH /imoveis/{id}`, `POST /familias/{id}/imoveis` | Só consulta, para filtro e associação |
| Resumo | `GET …/financas/resumo` | Integrado (painel) |

O OpenAPI não declara esquema de segurança nem respostas de erro; as regras de JWT, vínculo e códigos 400/403/404/409
foram confirmadas no código do backend (`main`). "Integrado" significa que o frontend chama o endpoint real pelo
cliente Spring; os fluxos foram exercitados com `fetch` simulado e com a API simulada local, **não** contra o Railway.

## Descoberta de família

| Situação devolvida por `GET /familias/minhas` | Comportamento |
| --- | --- |
| Uma família ativa | Selecionada automaticamente; nome no cabeçalho e papel em Configurações |
| Várias famílias | As telas com família pedem a escolha; troca em Configurações, que volta ao painel com os dados da família escolhida |
| Nenhuma | Estado "Nenhuma família vinculada"; nada é consultado nem enviado |
| 401 / erro / rede | Estado de sessão expirada ou de erro; nenhuma família é presumida |

- A consulta é feita **no servidor**, com o JWT da sessão Supabase; o navegador nunca envia o identificador do usuário.
- A preferência fica no cookie httpOnly `mc-familia` e só vale se estiver na lista devolvida pela API; um valor
  adulterado ou de vínculo encerrado é ignorado. O cookie é apagado ao sair.
- O Spring continua autorizando cada requisição (403 sem vínculo); a seleção é só contexto de navegação.
- `APP_DEV_FAMILY_ID` e `APP_ISOLATED_ENVIRONMENT` foram removidos: a API simulada local também responde
  `/familias/minhas`.
- **Imóveis:** cadastro só para ADMIN da família atual; edição só para quem é ADMIN em **todas** as suas famílias
  (a API não informa a família de cada imóvel). Com mais de uma família, imóveis não aparecem como opção em
  lançamentos e documentos.

## Revisão da Entrega C (11/11/2026)

| Verificação | Resultado |
| --- | --- |
| Responsividade (inspeção visual com screenshots) | 320 px em todas as 7 páginas financeiras, incluindo diálogos, menu mobile, mensagens de validação e tema escuro |
| Responsividade (medição no DOM) | 320, 375, 430, 768 e 1280 px nas 7 páginas: sem rolagem horizontal da página nem de contêineres internos |
| Limite da inspeção | Em 768 e 1280 px, o painel do navegador tinha cerca de 350 px de largura e os screenshots cobriram só a parte esquerda da página; a conclusão para essas larguras vem da medição |
| Corrigido | Submenu de Finanças cortava a seção atual em telas estreitas; tabela de contas escondia o saldo no celular e no tablet (agora em cartões até `lg`); envio duplicado; reativação de cancelado em duas etapas; data do saldo no fuso do servidor |

## Checagem simulada × integração executada

| Tipo | O que cobre | Como rodar |
| --- | --- | --- |
| **Testes automatizados** (fixtures, `fetch` simulado) | Centavos, datas civis, redirect seguro, env, cliente HTTP (headers, no-store, 204, 400 com `erros[]`, Problem Details, 401/403/404/409/413/5xx, rede, redirect), DTOs financeiros, schemas, Server Actions (família, 401/403/409, CANCELADO→EFETIVADO), formulários, confirmação, HTML antes da hidratação | `npm test` |
| **Checagem simulada** (`npm run dev:mock`) | Fluxo no navegador contra Supabase Auth e Spring **falsos** em `127.0.0.1` (JWT ES256 próprio, dados fictícios em memória, com as regras auditadas de categorias, contas, lançamentos e `GET /imoveis`) | `npm run dev:mock` → `http://localhost:3100` |
| **Integração executada** | Supabase e Spring reais com usuário autorizado | **Parcial**: confirmado que o Railway responde 401 sem token ou com token inválido. Leitura e escrita autenticadas pendentes (sem credencial de teste autorizada); roteiro em `docs/CHECKLIST_HOMOLOGACAO.md` |

**Validado no navegador com a API simulada (11/11/2026):** edição de imóvel (inclusive a recusa de apagar campo),
cadastro de imóvel, pagamento pela agenda com retorno a `/pagamentos`, envio de documento (arquivo acima de 4 MB
barrado no navegador; arquivo de 3,9 MB aceito pela Server Action), edição, exclusão lógica e download como anexo.
Responsividade medida no DOM em 320, 375, 430, 768 e 1280 px nas telas novas: sem rolagem horizontal. Não houve
inspeção por screenshot nesta entrega (painel do navegador oculto).

Usuários do modo simulado (senha `senha-ficticia-123`, válidos apenas nos servidores simulados):

| E-mail | Cenário |
| --- | --- |
| `casal@minhacasa.test` | 200 com competências 2026-11, 2026-10 e 2026-08 (2026-09 fica vazia); finanças com 3 categorias ativas e 1 inativa, 2 contas, 4 lançamentos (1 vencido, 1 cancelado), 1 imóvel autorizado e 1 documento; é ADMIN para cadastrar imóveis |
| `sem-vinculo@minhacasa.test` | nenhuma família (`[]` em `/familias/minhas`); estado vazio |
| (manutenções) | a família Exemplo tem 5 manutenções fictícias em situações diferentes; a Beta, nenhuma |
| `membro@minhacasa.test` | uma família como MEMBRO: sem cadastro nem edição de imóveis |
| `duas@minhacasa.test` | duas famílias (MEMBRO em uma, ADMIN na outra): escolha explícita, troca em Configurações |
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
9. Em `/financas/categorias`, envie vazio (erro no campo), crie "Feira", tente "mercado" e "Antiga" (409), renomeie e
   desative com confirmação.
10. Em `/financas/contas`, tente o saldo `12.34` (erro) e crie com `-1.234,50`. Confira o valor exato na tabela.
11. Em `/financas/lancamentos`, veja o "Vencido". Filtre por todas as competências + Cancelado e por imóvel. Crie um
    lançamento efetivado, edite um previsto, registre o pagamento dele e confirme que efetivado e cancelado não oferecem edição nem pagamento.
12. Em `/imoveis`, busque "são exemplo", abra o imóvel, edite o número e tente apagar a cidade (erro no campo).
    Cadastre um imóvel novo só com descrição e valor.
13. Em `/pagamentos`, registre o pagamento de um vencido e confira que ele vai para o histórico de efetivados.
15. Entre com `duas@…`: escolha a família, confira o nome no cabeçalho, troque em Configurações e veja os dados
    mudarem. Com `sem-vinculo@…`, veja o estado vazio; com `membro@…`, veja imóveis sem edição.
14. Em `/documentos/novo`, tente um arquivo acima de 4 MB (erro) e envie um PDF pequeno. No detalhe, baixe o
    arquivo, edite o tipo e exclua com confirmação.

Para a integração real, troque `.env.local` pelos valores do projeto e use `npm run dev`. Repita os passos 1 a 4
com um usuário vinculado e o passo 6 com um usuário sem vínculo.

## Bloqueios que dependem do Spring

> A auditoria completa para o responsável pelo backend (20 itens priorizados, evidências, contratos, decisões
> pendentes, plano e testes de aceitação) está em [`docs/AUDITORIA_BACKEND_PENDENCIAS.md`](docs/AUDITORIA_BACKEND_PENDENCIAS.md).
> A tabela abaixo resume o que afeta o frontend hoje.

| # | Bloqueio | Evidência | Impacto |
| --- | --- | --- | --- |
| 1 | ~~Não existe endpoint de descoberta das famílias do usuário~~ | **Resolvido em 11/11/2026**: `GET /familias/minhas` publicado no Railway | Integrado; `APP_DEV_FAMILY_ID` removido. Ver [Descoberta de família](#descoberta-de-família) |
| 2 | `GET /imoveis` sem `familiaId` no DTO | Resolvido o escopo (consultas autorizadas por usuário em `994ab47`). Porém o DTO não informa a família, então um usuário com várias famílias vê imóveis de todas | O campo de imóvel do lançamento pode listar imóvel de outra família do mesmo usuário; o Spring recusa (400) ao salvar |
| 3 | Sem configuração CORS | `SecurityConfig` não define `.cors(...)` | Upload direto do navegador (etapa 5, 10 MB > 4,5 MB da Vercel Function) indisponível |
| 4 | Documentos: envio de 10 MB | Listagem, detalhe, edição, exclusão lógica e download foram publicados em `bd83d09` (e estão na `main`). O `POST` multipart exige até 12 MB por requisição | Envio integrado até 4 MB por arquivo (limite de 4,5 MB da Vercel Function); de 4 MB a 10 MB depende de upload assinado no backend |
| 5 | Sem dados de membros para exibir autoria (`nome_exibicao`) nem o papel do usuário | Nenhum endpoint de membros | Autoria aparece como "Você" ou "Outro membro da família". O cadastro de imóvel (ADMIN) não pode ser liberado visualmente com segurança |
| 8 | `PUT` de lançamento aceita qualquer transição de situação | `LancamentoService.atualizar` não compara com a situação atual; só `registrarPagamento` responde 409 | O frontend trata CANCELADO como final (formulário e Server Action). Detalhes, decisões e testes em `docs/AUDITORIA_BACKEND_PENDENCIAS.md` |
| 9 | Lista de lançamentos limitada a 500 sem paginação | `LancamentoRepository.listar` usa `LIMIT 500` | A interface avisa quando o limite é atingido |
| 10 | Conta não informa o titular | `DadosDetalhamentoConta` não tem `titularUsuarioId` | A tela de contas não exibe titular |
| 6 | 401 e 403 sem corpo, e 400 de conversão sem `mensagem` | `include-message=never`. `TratadorDeErros` cobre só validação e imóvel | Não bloqueia: o frontend já trata respostas sem corpo |
| 7 | BigDecimal serializado como número JSON | `DadosResumoCompetencia` usa `BigDecimal` com o Jackson padrão | Não bloqueia: o frontend preserva o texto-fonte. Serializar como string tornaria o contrato mais robusto |

### Proposta original de contrato: descoberta de famílias (publicada em 11/11/2026 como `{ id, nome, papel }`)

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
