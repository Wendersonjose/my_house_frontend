# Pendências de integração com o backend

> Consolidado em 11/11/2026 a partir do OpenAPI publicado (24 operações) e da leitura da `main` do backend (`7a87fdc`). Nenhum
> arquivo do backend foi alterado. A análise detalhada de cada item (evidência com arquivo e linha, contrato
> proposto, testes de aceitação) está em [`AUDITORIA_BACKEND_PENDENCIAS.md`](AUDITORIA_BACKEND_PENDENCIAS.md); os
> códigos `BACK-0xx` remetem a ela. Itens novos desta entrega aparecem como **NOVO**.

## Resolvido

| Item | Situação |
| --- | --- |
| BACK-001 · `GET /familias/minhas` | **Publicado** no Railway (`[{ id, nome, papel }]`, só vínculos ativos) e integrado ao frontend nesta entrega. Leitura autenticada ainda não homologada (ver checklist) |
| Manutenções não publicadas | **Publicadas** (backend `main`, PR #7); rotas no Swagger em 14/12/2026 |
| Fornecedores e cotações | **Publicados** (backend `main` `6585d02`, PR #8) e integrados ao frontend na branch `feat/modulo-cotacoes` |

## 1. Endpoint ausente

| Item | Funcionalidade bloqueada | Menor alteração no backend | Ajuste no frontend depois |
| --- | --- | --- | --- |
| BACK-006 · Membros da família | Nomes de autor/responsável e escolha do responsável entre membros ativos (o papel do próprio usuário já vem de `/familias/minhas`) | `GET /familias/{id}/membros` com `usuarioId`, `nomeExibicao`, `papel` | Trocar "Outro membro da família" pelo nome; esconder ações de ADMIN |
| BACK-003 · Imóveis por família | Filtro de imóvel em lançamentos e documentos sem ambiguidade entre famílias | `GET /familias/{id}/imoveis` (ou `familiaId` no DTO) | Trocar `listarImoveisAutorizados` pela rota com família |
| **NOVO** · Upload assinado | Envio de arquivos entre 4 MB e 10 MB pelo site | Endpoint que devolva URL assinada de upload do Storage (validação de família, tipo e tamanho no backend) e confirme os metadados depois | Enviar o arquivo direto à URL assinada; manter a Server Action só para os metadados |
| Saldo, transferências, orçamentos, despesas por categoria/responsável | Indicadores do painel além do resumo por competência | Endpoints de leitura sobre as views V5 já existentes | Novos blocos no painel; nada é estimado até lá |

| **NOVO** · Edição e exclusão de fornecedor | Corrigir nome, telefone ou e-mail de um fornecedor cadastrado | `PUT`/`DELETE …/fornecedores/{id}` (exclusão lógica, sem quebrar cotações existentes) | Tela de fornecedores |
| **NOVO** · Exclusão de cotação | Remover uma proposta registrada por engano | `DELETE …/cotacoes/{c}` (regras para cotação selecionada) | Botão "Excluir cotação" com confirmação |
| **NOVO** · Imóveis da família para manutenções | Cadastro de manutenção por quem tem mais de uma família (sem opções de imóvel) | Mesma rota de BACK-003 (`GET /familias/{id}/imoveis`) | Trocar `carregarImoveisManutencao` pela rota com família |

## 2. Contrato incompatível

| Item | Efeito | Menor alteração | Ajuste no frontend depois |
| --- | --- | --- | --- |
| BACK-004 · `PATCH /imoveis/{id}` trata `null` como "manter" | Não é possível apagar um campo já preenchido; o formulário avisa e recusa | Aceitar remoção explícita (JSON Merge Patch ou lista de campos a limpar) | Enviar a remoção quando o campo for esvaziado |
| BACK-020 · `vencimento` obrigatório no DTO e opcional no banco | Lançamentos antigos sem vencimento não podem ser regravados sem informar a data | Alinhar DTO e banco | Tornar o campo opcional no formulário |
| BACK-017 · Decimal como número JSON | Exige leitura especial no frontend (já feita) | Serializar `BigDecimal` como string | Simplificar o parser |
| **NOVO** · OpenAPI incompleto | Swagger sem esquema de segurança, sem respostas de erro e com 200 onde o código devolve 201/204 | Anotar `@SecurityRequirement`, `@ApiResponse` e os códigos reais | Nenhum |
| BACK-009 · Formato de erros heterogêneo | Mensagens genéricas quando a API responde sem corpo | Problem Details com `code` estável | Mapear `code` → mensagem |

| **NOVO** · Versão não exposta no DTO de manutenção | O `@Version` só detecta conflito entre transações simultâneas; um formulário aberto há horas sobrescreve alterações feitas depois (o PUT é completo) | Expor `versao` em `DadosDetalhamentoManutencao` e exigi-la no PUT/PATCH (ou `If-Match`/ETag), respondendo 409 se divergir | Enviar a versão lida; o fluxo de conflito já existe |
| **NOVO** · Mensagens de 409/400 de manutenção sem corpo | `ResponseStatusException` com `include-message=never` chega sem texto; o site usa mensagens próprias | Devolver `{ mensagem }` também nesses casos (como no conflito de versão) | Exibir o texto da API |
| **NOVO** · 404/409 de cotações sem mensagem | Três motivos diferentes de 409 (sem itens, último item de cotação selecionada, manutenção finalizada) chegam iguais; o site consulta a manutenção de novo para escolher a mensagem | Devolver `{ mensagem }` (ou `code` estável) nos `ResponseStatusException` | Exibir o texto/código da API e dispensar a consulta extra |
| **NOVO** · Listagem de cotações sem quantidade de itens | Na lista não dá para saber se a seleção será recusada por falta de itens | Incluir `quantidadeItens` em `DadosListagemCotacao` | Desativar "Selecionar" também na lista |
| **NOVO** · `dataInicio`/`dataConclusao` com `LocalDate.now()` do servidor | Perto da meia-noite, a data pode ficar um dia à frente do horário de Brasília (como BACK-008) | Usar `ZoneId.of("America/Sao_Paulo")` | Nenhum |

## 3. Problema de autorização

| Item | Risco | Menor alteração | Observação |
| --- | --- | --- | --- |
| BACK-004 · Edição de imóvel sem ADMIN | Qualquer membro altera dados cartoriais e valores **chamando a API diretamente** | `verificarAdministrador` no `ImovelService.atualizar` | O site agora bloqueia: só libera a edição para quem é ADMIN em todas as suas famílias (a API não diz a família de cada imóvel). Não é autorização: a regra precisa existir na API |
| BACK-005 · Unicidade global de imóvel | 409 revela que o imóvel existe em outra família | Unicidade por família ou mensagem genérica | O frontend mostra mensagem genérica de duplicidade |
| BACK-003 · `GET /imoveis` mistura famílias | Associação ambígua em lançamentos e documentos | Rota por família | Com mais de uma família, o site não oferece imóveis como opção nem filtro; com uma família, a lista é dela. O Spring recusa (400/404) imóvel de outra família |

## 4. Problema de integridade

| Item | Regra aprovada pelo proprietário | Situação na API | Proteção no frontend |
| --- | --- | --- | --- |
| BACK-002 · `PUT` aceita qualquer transição | Cancelado é definitivo; efetivado não é editado | **Não aplicada** | Formulário e Server Action recusam editar EFETIVADO e CANCELADO (o `PUT` nem é enviado) |
| BACK-002 · `/pagar` em lançamento efetivado | Pagamento repetido deve responder 409 | **Não aplicada**: regrava a data | A Server Action consulta a situação e só paga PREVISTO; a 409 da API é exibida sem sucesso falso |
| **NOVO** · Cotação sem versão | Duas pessoas editando a mesma cotação não devem se sobrescrever | Só há bloqueio pessimista dentro da transação; o `PUT` grava o que chegar por último | Trava de envio duplicado; dados sempre relidos ao abrir formulários |
| BACK-012 · Concorrência | Duas edições simultâneas não devem se sobrescrever | Sem versão otimista | Trava de envio duplicado; a janela entre a consulta e o `PUT` só fecha no backend |
| BACK-015 · Data de pagamento futura | — | Aceita | O frontend recusa data futura (Brasília) |
| BACK-011 · Limite de 500 lançamentos | — | `LIMIT 500` sem paginação | Aviso explícito quando a lista atinge o limite |

> A proteção do frontend **não substitui** a regra no backend: chamadas diretas à API ainda conseguem fazer as
> transições proibidas.

## 5. Melhoria opcional

| Item | Benefício |
| --- | --- |
| **NOVO** · Enumeração de `papel` no OpenAPI | `ADMIN`/`MEMBRO` documentados como enum em `DadosFamiliaUsuario` |
| **NOVO** · Respostas de erro de `/familias/minhas` no OpenAPI | Documentar 401 |

| **NOVO** · Limite de tamanho em `descricao` e `observacao` de manutenção | Hoje são `TEXT` sem limite no DTO; o site limita a 5.000 caracteres |
| **NOVO** · Filtros e paginação em `GET …/manutencoes` | Hoje o site filtra e ordena a lista inteira no navegador |
| **NOVO** · Ordem dos itens da cotação | A consulta não tem `ORDER BY`; o site ordena por descrição para os itens não mudarem de lugar |
| **NOVO** · Limite de tamanho em `observacao` de cotação e fornecedor | `TEXT` sem limite no DTO; o site limita a 5.000 caracteres (`LIMITE_OBSERVACAO` em `src/features/cotacoes/schemas.ts`, com aviso no campo). Quando a API definir um limite, alinhar os dois |

### Demais melhorias

| Item | Benefício |
| --- | --- |
| BACK-007 · Titular no DTO de conta | Exibir de quem é a conta |
| BACK-008 · Data padrão no fuso de Brasília | Hoje o frontend envia a data explicitamente |
| BACK-010 · Corrida na unicidade de categoria | Trocar 500 por 409 |
| BACK-013 / BACK-014 · Responsável e auditoria de alterações | Escolher o responsável entre membros ativos; registrar quem alterou |
| BACK-016 · Reativar categoria | Reaproveitar nomes |
| BACK-018 · Mensagem "categorio é Obrigatório" | Texto correto |
| BACK-019 · CORS para upload direto | Alternativa à URL assinada |
| **NOVO** · Enumeração de `tipoDocumento` | Lista oficial de tipos em vez de texto livre |

## Limites da plataforma (não dependem do backend)

| Limite | Valor | Tratamento |
| --- | --- | --- |
| Corpo de requisição de uma Vercel Function | 4,5 MB | Envio limitado a 4 MB por arquivo; envelope multipart medido em ~1,3 KB no pior caso (requisição ≈ 4,2 MB); `serverActions.bodySizeLimit = "4.5mb"` recusa o excedente |
| Resposta de uma Vercel Function | 4,5 MB sem streaming | O download é repassado em streaming; **homologar** com arquivo maior que 4,5 MB na Vercel |
