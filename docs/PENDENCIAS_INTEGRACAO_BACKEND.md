# Pendências de integração com o backend

> Consolidado em 11/11/2026 a partir do OpenAPI publicado e da leitura da `main` do backend (`85cd0d1`). Nenhum
> arquivo do backend foi alterado. A análise detalhada de cada item (evidência com arquivo e linha, contrato
> proposto, testes de aceitação) está em [`AUDITORIA_BACKEND_PENDENCIAS.md`](AUDITORIA_BACKEND_PENDENCIAS.md); os
> códigos `BACK-0xx` remetem a ela. Itens novos desta entrega aparecem como **NOVO**.

## 1. Endpoint ausente

| Item | Funcionalidade bloqueada | Menor alteração no backend | Ajuste no frontend depois |
| --- | --- | --- | --- |
| BACK-001 · `GET /familias/minhas` | **Todas as telas com família em produção**: finanças, pagamentos, documentos, painel e cadastro de imóvel | Expor as famílias do usuário do JWT com `familiaId`, nome, papel e vínculo ativo (dados já existem em `fin_membro`) | Em andamento no backend: branch local `feat/descoberta-familias-usuario` (`14b8295`) com `GET /familias/minhas` → `[{ id, nome, papel }]`, só vínculos ativos. **Ainda não publicado no Swagger.** No frontend, `parseFamiliasMinhas` e `escolherFamilia` (`src/lib/family/selecao.ts`) já leem esse formato; falta chamá-los em `resolveFamilyContext` e guardar a preferência em cookie httpOnly. Nenhuma tela muda |
| BACK-006 · Membros e papéis | Nomes de autor/responsável; saber se o usuário é ADMIN antes de tentar | `GET /familias/{id}/membros` com `usuarioId`, `nomeExibicao`, `papel` | Trocar "Outro membro da família" pelo nome; esconder ações de ADMIN |
| BACK-003 · Imóveis por família | Filtro de imóvel em lançamentos e documentos sem ambiguidade entre famílias | `GET /familias/{id}/imoveis` (ou `familiaId` no DTO) | Trocar `listarImoveisAutorizados` pela rota com família |
| **NOVO** · Upload assinado | Envio de arquivos entre 4 MB e 10 MB pelo site | Endpoint que devolva URL assinada de upload do Storage (validação de família, tipo e tamanho no backend) e confirme os metadados depois | Enviar o arquivo direto à URL assinada; manter a Server Action só para os metadados |
| Saldo, transferências, orçamentos, despesas por categoria/responsável | Indicadores do painel além do resumo por competência | Endpoints de leitura sobre as views V5 já existentes | Novos blocos no painel; nada é estimado até lá |

## 2. Contrato incompatível

| Item | Efeito | Menor alteração | Ajuste no frontend depois |
| --- | --- | --- | --- |
| BACK-004 · `PATCH /imoveis/{id}` trata `null` como "manter" | Não é possível apagar um campo já preenchido; o formulário avisa e recusa | Aceitar remoção explícita (JSON Merge Patch ou lista de campos a limpar) | Enviar a remoção quando o campo for esvaziado |
| BACK-020 · `vencimento` obrigatório no DTO e opcional no banco | Lançamentos antigos sem vencimento não podem ser regravados sem informar a data | Alinhar DTO e banco | Tornar o campo opcional no formulário |
| BACK-017 · Decimal como número JSON | Exige leitura especial no frontend (já feita) | Serializar `BigDecimal` como string | Simplificar o parser |
| **NOVO** · OpenAPI incompleto | Swagger sem esquema de segurança, sem respostas de erro e com 200 onde o código devolve 201/204 | Anotar `@SecurityRequirement`, `@ApiResponse` e os códigos reais | Nenhum |
| BACK-009 · Formato de erros heterogêneo | Mensagens genéricas quando a API responde sem corpo | Problem Details com `code` estável | Mapear `code` → mensagem |

## 3. Problema de autorização

| Item | Risco | Menor alteração | Observação |
| --- | --- | --- | --- |
| BACK-004 · Edição de imóvel sem ADMIN | Qualquer membro altera dados cartoriais e valores | `verificarAdministrador` no `ImovelService.atualizar` | O frontend avisa a regra, mas **não pode** aplicá-la: não conhece o papel (BACK-006) |
| BACK-005 · Unicidade global de imóvel | 409 revela que o imóvel existe em outra família | Unicidade por família ou mensagem genérica | O frontend mostra mensagem genérica de duplicidade |
| BACK-003 · `GET /imoveis` mistura famílias | Associação ambígua em lançamentos e documentos | Rota por família | O Spring recusa (400/404) imóvel de outra família; o frontend repassa a mensagem |

## 4. Problema de integridade

| Item | Regra aprovada pelo proprietário | Situação na API | Proteção no frontend |
| --- | --- | --- | --- |
| BACK-002 · `PUT` aceita qualquer transição | Cancelado é definitivo; efetivado não é editado | **Não aplicada** | Formulário e Server Action recusam editar EFETIVADO e CANCELADO (o `PUT` nem é enviado) |
| BACK-002 · `/pagar` em lançamento efetivado | Pagamento repetido deve responder 409 | **Não aplicada**: regrava a data | A Server Action consulta a situação e só paga PREVISTO; a 409 da API é exibida sem sucesso falso |
| BACK-012 · Concorrência | Duas edições simultâneas não devem se sobrescrever | Sem versão otimista | Trava de envio duplicado; a janela entre a consulta e o `PUT` só fecha no backend |
| BACK-015 · Data de pagamento futura | — | Aceita | O frontend recusa data futura (Brasília) |
| BACK-011 · Limite de 500 lançamentos | — | `LIMIT 500` sem paginação | Aviso explícito quando a lista atinge o limite |

> A proteção do frontend **não substitui** a regra no backend: chamadas diretas à API ainda conseguem fazer as
> transições proibidas.

## 5. Melhoria opcional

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
