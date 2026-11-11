# Auditoria do backend · pendências para integração com o frontend

| Item | Valor |
| --- | --- |
| Repositório auditado | `Wendersonjose/my_house_api` |
| Referência | `main` em `994ab47` (merge de `fix/autorizacao-imoveis-por-familia`, `a541b94`) |
| Data | 11/11/2026 |
| Método | Leitura do código por um clone **somente leitura**. Nenhum arquivo, branch, commit, migration, banco, Supabase ou Railway foi alterado |
| Fora do escopo | Alterações locais não enviadas no diretório `meu-imovel-api` (`SecurityConfig.java` e `application.properties`), que não estão na `main` |
| Escrito para | Responsável pelo backend. As soluções são propostas; nada foi implementado |

Convenções: `J/` = `src/main/java/com/wenderson/meuimovel/` e `M/` = `src/main/resources/db/migration/`. As linhas
se referem a `994ab47`.

---

## 1. Resumo executivo

### Crítico

- **BACK-001**: não existe `GET /familias/minhas`. O frontend não consegue descobrir a família do usuário e, em
  produção, todas as telas financeiras ficam bloqueadas.

### Alta prioridade

- **BACK-002**: o `PUT` de lançamento aceita qualquer mudança de situação, inclusive CANCELADO → EFETIVADO e
  CANCELADO → PREVISTO, contornando o 409 do `PATCH /pagar`. O `/pagar` também regrava a data de pagamento de um
  lançamento já efetivado.
- **BACK-003**: `GET /imoveis` devolve imóveis de **todas** as famílias do usuário, sem `familiaId` no DTO. Não dá
  para listar com segurança os imóveis da família em uso.
- **BACK-004**: o cadastro de imóvel exige ADMIN, mas a atualização (`PATCH /imoveis/{id}`) aceita qualquer membro
  ativo.
- **BACK-005**: a unicidade de imóvel é global. O 409 informa que existe um imóvel com aquele CNM, matrícula ou
  cadastro municipal **em outra família**, e corridas viram 500.

### Melhorias recomendadas

- **BACK-006**: endpoint de membros (nome de exibição e papel) para autoria e permissões na interface.
- **BACK-007**: conta sem titular no DTO, e o titular é sempre quem criou.
- **BACK-008**: data padrão do saldo inicial em `LocalDate.now()` no fuso do servidor.
- **BACK-009**: erros em vários formatos, com mensagens suprimidas, e falhas de integridade virando 500.
- **BACK-010**: corrida na unicidade de categorias (500 em vez de 409).
- **BACK-011**: lista de lançamentos truncada em 500 sem paginação nem aviso.
- **BACK-012**: sem controle de concorrência (última escrita vence) e sem idempotência no `POST`.
- **BACK-013** a **BACK-020**: responsável fixo, auditoria de alteração, regras de datas, categoria desativada sem
  reativação, decimal como número JSON, CORS, divergência de `vencimento`, mensagem com erro de digitação.

### Funcionalidades bloqueadas no frontend

| Funcionalidade | Bloqueio |
| --- | --- |
| Qualquer tela financeira em produção (resumo, categorias, contas, lançamentos) | BACK-001 |
| Seleção de família para quem pertence a mais de uma | BACK-001 |
| Listagem de imóveis da família em uso (filtro e campo do lançamento, módulo Imóveis) | BACK-003 |
| Liberar cadastro e edição de imóvel só para quem pode | BACK-004, BACK-006 |
| Nomes de autor e responsável; papel do usuário | BACK-006 |
| Titular da conta | BACK-007 |
| Reativar lançamento cancelado; editar ou cancelar efetivado (o frontend bloqueia por precaução) | BACK-002 (decisão) |
| Envio de documentos de até 10 MB direto do navegador | BACK-019 |

---

## 2. Matriz de problemas

### BACK-001 · Descoberta das famílias do usuário

| Campo | Informação |
| --- | --- |
| Prioridade | **Crítica** |
| Módulo | Família / autorização |
| Problema | Não há endpoint que informe as famílias às quais o usuário autenticado pertence |
| Evidência | Nenhum controller mapeia `/familias` sem `{familiaId}` (`J/controller/*`). Tabelas `financas.fin_familia` (`M/V4…sql:9-13`) e `financas.fin_membro` (`M/V4…sql:17-25`), com `usuario_id` = `sub` do JWT, `papel` ADMIN/MEMBRO e `ativo`. Índice `idx_fin_membro_usuario … WHERE ativo = true` (`M/V4…sql:27`) já atende a consulta. `UsuarioAutenticado.obterUsuarioId()` lê o `sub` validado |
| Comportamento atual | O frontend só funciona com um UUID fixo em ambiente de desenvolvimento (`APP_DEV_FAMILY_ID`). Em produção, todas as telas mostram "Família ainda não identificada" |
| Comportamento esperado | O frontend obtém, a partir do JWT, só as famílias com vínculo ativo e seleciona automaticamente quando houver uma |
| Impacto | UX (produção inutilizável) e segurança (evita UUID fixo) |
| Solução proposta | `FamiliaController` → `FamiliaService` (usa `UsuarioAutenticado`) → consulta em `MembroFamiliaRepository` com `JOIN fin_familia`, filtrando `usuario_id = :sub AND ativo = TRUE`. DTO record. Sem parâmetro de usuário vindo do cliente. Lista vazia quando não há vínculo; nunca criar família automaticamente |
| Contrato HTTP | `GET /familias/minhas` → 200 `[{ id, nome, papel }]` (ver §3.1) |
| Testes necessários | Sem JWT (401); JWT inválido (401); sem vínculo (200 `[]`); vínculo inativo (200 `[]`); uma família; várias famílias (ordem estável); família de terceiros nunca aparece |
| Dependências | Nenhuma migration. Novo controller/service/DTO e método no repository |
| Risco de regressão | Baixo (rota nova, somente leitura) |

### BACK-002 · Transições de situação do lançamento

| Campo | Informação |
| --- | --- |
| Prioridade | **Alta** |
| Módulo | Lançamento |
| Problema | O `PUT` aceita qualquer situação, sem considerar a situação atual. O `/pagar` regrava lançamentos já efetivados |
| Evidência | `J/domain/financas/lancamento/LancamentoService.java:44-50` (`atualizar` chama `localizar` e `validar`, sem comparar `atual.status()` com `dados.status()`). `:53-61` (`registrarPagamento` só bloqueia CANCELADO). `LancamentoRepository.java:108-123` (`UPDATE … status = :status`) e `:125-131` (`SET status = 'EFETIVADO', efetivado_em = :dataPagamento`, sem condição de situação) |
| Comportamento atual | (a) `PUT` CANCELADO → EFETIVADO é aceito, contornando o 409 do `/pagar`. (b) CANCELADO → PREVISTO e depois → EFETIVADO. (c) `/pagar` em EFETIVADO troca a data de pagamento silenciosamente. (d) Valor, conta e tipo de um efetivado podem ser alterados pelo `PUT` |
| Comportamento esperado | Transições explícitas e verificadas no service, com 409 para as não permitidas. **As regras dependem de decisão do proprietário** (§4.1, D1 a D4) |
| Impacto | Integridade financeira |
| Solução proposta | Tabela de transições no service (ou método no domínio), verificada antes do `UPDATE` em `atualizar` e `registrarPagamento`. Para evitar corrida, usar `UPDATE … WHERE id = :id AND status = :statusEsperado` e checar a contagem de linhas. Sugestão mínima e conservadora: PREVISTO → EFETIVADO/CANCELADO; EFETIVADO → (nenhuma, salvo estorno decidido); CANCELADO → (nenhuma) |
| Contrato HTTP | Sem rota nova. `PUT …/lancamentos/{id}` e `PATCH …/{id}/pagar` respondem **409** com código estável (por exemplo `TRANSICAO_STATUS_INVALIDA` ou `LANCAMENTO_JA_EFETIVADO`, ver BACK-009) |
| Testes necessários | Cada par (de → para) permitido e proibido. `/pagar` em PREVISTO (200), CANCELADO (409) e EFETIVADO (409 ou idempotente, conforme D3). Dois `PUT` concorrentes com situações diferentes |
| Dependências | Service e repository. Sem migration |
| Risco de regressão | Médio (clientes que editam efetivados deixam de conseguir) |

> Proteção já no frontend (commit desta revisão): o formulário e a Server Action não permitem **nenhuma** mudança a
> partir de CANCELADO. Isso não protege a API de outros clientes, e a checagem (GET antes do PUT) tem uma pequena
> janela de corrida que só o backend fecha.

### BACK-003 · Imóveis de várias famílias em `GET /imoveis`

| Campo | Informação |
| --- | --- |
| Prioridade | **Alta** |
| Módulo | Imóvel |
| Problema | A listagem autorizada reúne imóveis de todas as famílias em que o usuário é membro ativo, e o DTO não informa a família |
| Evidência | `J/domain/imovel/ImovelRepository.java:44-55` (`findAllAutorizados`: `JOIN fin_imovel_familia … JOIN fin_membro … WHERE fm.usuario_id = :usuarioId AND fm.ativo = TRUE`). `J/domain/imovel/DadosDetalhamentoImovel.java:7-8` (sem `familiaId`). `J/controller/ImovelController.java:46-49` |
| Comportamento atual | Quem pertence a duas famílias vê os imóveis de ambas no filtro e no campo de imóvel do lançamento da família A. Ao salvar, o Spring recusa com 400 (`LancamentoService.java:86-88`), e o filtro por imóvel de outra família devolve lista vazia |
| Comportamento esperado | Listagem restrita à família em uso, validando o vínculo |
| Impacto | UX e confidencialidade entre famílias do mesmo usuário (o usuário tem acesso a ambas, mas a mistura induz a erro) |
| Solução proposta | `GET /familias/{familiaId}/imoveis` com `verificarAcesso(familiaId, sub)` e consulta por `fin_imovel_familia.familia_id = :familiaId`. Opcionalmente, incluir `familiaId` no `DadosDetalhamentoImovel`. Manter `GET /imoveis` para compatibilidade ou descontinuar depois |
| Contrato HTTP | §3.2 |
| Testes necessários | Sem vínculo (403); vínculo inativo (403); família A não vê imóvel da B; usuário com A e B vê só A em `/familias/A/imoveis`; `familiaId` inexistente (403, sem revelar existência) |
| Dependências | Repository (nova query), controller, service. Sem migration |
| Risco de regressão | Baixo |

### BACK-004 · Atualização de imóvel sem exigência de ADMIN

| Campo | Informação |
| --- | --- |
| Prioridade | **Alta** (depende de D5) |
| Módulo | Imóvel / autorização |
| Problema | O cadastro exige ADMIN ativo; a atualização só exige que o imóvel esteja autorizado ao usuário (qualquer papel) |
| Evidência | `J/domain/imovel/ImovelService.java:37-58` (`cadastrar` chama `verificarAdministrador`) e `:76-84` (`atualizar` usa só `buscarPorId` → `findByIdAutorizado`). `J/domain/financas/AutorizacaoFamiliaService.java:38-53` |
| Comportamento atual | Um MEMBRO pode alterar valor, matrícula, CNM e cartório do imóvel. Além disso, o PATCH não consegue **limpar** um campo: `null` significa "não alterar" (`J/domain/imovel/Imovel.java:121-146`) |
| Comportamento esperado | Política de papel coerente entre cadastro e atualização, conforme decisão. Forma explícita de limpar campos, se necessário |
| Impacto | Segurança (autorização) e integridade cadastral |
| Solução proposta | Em `atualizar`, obter a família do imóvel (`fin_imovel_familia`) e chamar `verificarAdministrador` se a decisão for "só ADMIN". Para limpar campos, usar JSON Merge Patch ou uma lista `camposParaLimpar` |
| Contrato HTTP | `PATCH /imoveis/{id}` → **403** (sem corpo ou Problem Details `PERMISSAO_INSUFICIENTE`) para MEMBRO, se decidido |
| Testes necessários | ADMIN atualiza (200); MEMBRO (403 ou 200, conforme D5); vínculo inativo (404, sem revelar); imóvel de outra família (404) |
| Dependências | Repository para obter a família do imóvel. Sem migration |
| Risco de regressão | Médio |

### BACK-005 · Unicidade global de imóveis e vazamento por 409

| Campo | Informação |
| --- | --- |
| Prioridade | **Alta** (depende de D6) |
| Módulo | Imóvel |
| Problema | CNM, cartório+matrícula e cidade+UF+cadastro municipal são únicos no sistema inteiro, e a mensagem do 409 confirma a existência do registro, mesmo que pertença a outra família. Entre a checagem e o `INSERT` há corrida que vira 500 |
| Evidência | `M/V3__add_unique_constraints_imovel.sql:1-9` (constraints globais). `J/domain/imovel/ValidadorCadastroImovel.java:29-66` (`existsByCnm`, `existsByCartorioAndMatricula`, `existsByCidadeAndUfAndCadastroMunicipal`) e `:70-145` (atualização). `J/infra/exception/TratadorDeErros.java:17-24` (409 com a mensagem). Não há handler para `DataIntegrityViolationException` |
| Comportamento atual | Família B tenta cadastrar o CNM já cadastrado pela A e recebe 409 "Já existe um imóvel cadastrado com este CNM", o que confirma o dado de A |
| Comportamento esperado | Decisão de negócio (D6): unicidade global (um imóvel real pertence a uma só família) com mensagem neutra, ou unicidade por família. Em ambos os casos, a violação da constraint vira 409 controlado, nunca 500 |
| Impacto | Confidencialidade entre famílias e estabilidade |
| Solução proposta | Mensagem neutra (por exemplo "Não foi possível cadastrar: dados cartoriais já registrados. Contate o suporte") ou unicidade por família via migration nova. Tratar `DataIntegrityViolationException` com 409 genérico |
| Contrato HTTP | `POST /familias/{familiaId}/imoveis` e `PATCH /imoveis/{id}` → 409 com código `IMOVEL_DUPLICADO`, sem dizer onde existe |
| Testes necessários | Duplicado na mesma família (409); duplicado em outra família (409 com mensagem neutra ou 201, conforme D6); dois cadastros concorrentes (um 201 e um 409, nunca 500) |
| Dependências | Possível migration nova (se a unicidade passar a ser por família); handler de erros |
| Risco de regressão | Médio |

### BACK-006 · Membros e papéis

| Campo | Informação |
| --- | --- |
| Prioridade | Média |
| Módulo | Família / membro |
| Problema | Não há como o frontend saber o papel do usuário nem o nome de exibição de autor e responsável |
| Evidência | `fin_membro.nome_exibicao` e `papel` (`M/V4…sql:20-21`). `DadosDetalhamentoLancamento` só tem `autorUsuarioId` e `responsavelUsuarioId`. Nenhum endpoint de membros |
| Comportamento atual | O frontend exibe "Você" ou "Outro membro da família". Não consegue esconder ou desabilitar ações que exigem ADMIN e depende do 403 |
| Comportamento esperado | Lista dos membros **ativos da própria família** com nome de exibição e papel, e o papel do usuário em `/familias/minhas` |
| Impacto | UX e transparência de autoria |
| Solução proposta | `GET /familias/{familiaId}/membros` com `verificarAcesso`, retornando só membros ativos (e opcionalmente os inativos que aparecem em lançamentos antigos, marcados como tal). Não expor e-mail nem dados do provedor de autenticação |
| Contrato HTTP | §3.3 |
| Testes necessários | Sem vínculo (403); só membros da família consultada; não lista membros de outra família; inativo marcado ou omitido conforme decisão |
| Dependências | Nenhuma migration |
| Risco de regressão | Baixo |

### BACK-007 · Titular da conta

| Campo | Informação |
| --- | --- |
| Prioridade | Média (depende de D7) |
| Módulo | Conta |
| Problema | O titular é sempre quem criou a conta, e o DTO não o informa |
| Evidência | `J/domain/financas/conta/ContaRepository.java:27-28` (`titular_usuario_id = :usuarioId`). `J/domain/financas/conta/DadosDetalhamentoConta.java:7-13` (sem titular). `M/V4…sql:44` (`titular_usuario_id UUID NOT NULL` com FK para `fin_membro`) |
| Comportamento atual | Criador e titular financeiro se confundem; o frontend não exibe titular |
| Comportamento esperado | Titular explícito, escolhido entre membros ativos da família (se decidido), e devolvido no DTO |
| Impacto | Integridade da informação e UX |
| Solução proposta | Adicionar `titularUsuarioId` (opcional) em `DadosCadastroConta`, validado como membro ativo, com padrão no criador. Incluir `titularUsuarioId` em `DadosDetalhamentoConta`. Se o criador também tiver de ser registrado, exige migration nova (`criado_por_usuario_id`) |
| Contrato HTTP | `POST …/contas` com `titularUsuarioId?`; resposta com `titularUsuarioId` (§3.4) |
| Testes necessários | Titular de outra família (400 ou 403); titular inativo (400); padrão = criador |
| Dependências | DTOs e repository. Migration só se precisar guardar o criador |
| Risco de regressão | Baixo |

### BACK-008 · Data padrão do saldo inicial no fuso do servidor

| Campo | Informação |
| --- | --- |
| Prioridade | Média |
| Módulo | Conta |
| Problema | `dataSaldoInicial` ausente vira `LocalDate.now()` no fuso da JVM |
| Evidência | `J/domain/financas/conta/ContaService.java:25` |
| Comportamento atual | Com JVM em UTC (comum em containers), uma conta criada após as 21h em Brasília recebe a data do dia seguinte |
| Comportamento esperado | Data civil no fuso de negócio (America/Sao_Paulo) ou campo obrigatório |
| Impacto | Integridade de datas |
| Solução proposta | `LocalDate.now(ZoneId.of("America/Sao_Paulo"))` via `Clock` injetável, ou tornar o campo obrigatório. **Mitigado no frontend**, que já envia a data de hoje de Brasília |
| Contrato HTTP | Sem mudança |
| Testes necessários | `Clock` fixo às 23h30 de Brasília (02h30 UTC do dia seguinte) → data de Brasília |
| Dependências | Configuração do `Clock` |
| Risco de regressão | Baixo |

### BACK-009 · Contrato de erros

| Campo | Informação |
| --- | --- |
| Prioridade | Média |
| Módulo | Transversal |
| Problema | Formatos heterogêneos, mensagens de regra suprimidas e falhas de integridade sem tratamento |
| Evidência | `J/infra/exception/TratadorDeErros.java:17-49` (só `ImovelDuplicadoException` → `{mensagem}`, `ImovelNaoEncontradoException` → `{mensagem}` e `MethodArgumentNotValidException` → `{status, mensagem, erros[]}`). `src/main/resources/application.properties:14-16` (`include-message=never`): todo `ResponseStatusException` (400, 404 e 409 de lançamento, categoria e documento) sai **sem** a mensagem. 401/403 do Spring Security sem corpo. Sem handlers para `DataIntegrityViolationException` e `HttpMessageNotReadableException` (enum inválido, JSON malformado). Problem Details não habilitado |
| Comportamento atual | O frontend não distingue "conta inativa", "categoria de outro tipo" e "imóvel não vinculado" (todos são 400 sem corpo) e precisa de mensagens genéricas por operação. Corridas de unicidade viram 500 |
| Comportamento esperado | Formato único (RFC 9457 Problem Details) com `code` estável, `detail` seguro para o usuário e `errors[]` por campo, sem stack trace, SQL ou nomes internos |
| Impacto | UX e manutenção |
| Solução proposta | `spring.mvc.problemdetails.enabled=true` e um `@RestControllerAdvice` que converta `ResponseStatusException` e exceções de domínio em `ProblemDetail` com propriedades `code` e `errors`. Mapear `DataIntegrityViolationException` → 409 genérico, `HttpMessageNotReadableException` → 400 e `MaxUploadSizeExceededException` → 413. Manter `erros[]` durante a transição, porque o frontend já lê `erros[].campo` e `mensagem`, além de `detail` e `title` |
| Contrato HTTP | §3.5 |
| Testes necessários | Um teste por status (400 de validação, 400 de regra, 401, 403, 404, 409, 413, 500) verificando o formato e a ausência de dados internos |
| Dependências | Handler global; ajustar os testes de controller existentes |
| Risco de regressão | Médio (mudança de formato; o frontend tolera ambos) |

### BACK-010 · Corrida na unicidade de categorias

| Campo | Informação |
| --- | --- |
| Prioridade | Média |
| Módulo | Categoria |
| Problema | `existsBy…` seguido de `saveAndFlush`; dois cadastros simultâneos com o mesmo nome violam o índice único e geram 500 |
| Evidência | `J/domain/financas/categoria/CategoriaService.java:38-41` e `:121-133`. `M/V4…sql:39` (`uk_fin_categoria_nome`) |
| Comportamento atual | 409 no caso comum e 500 na corrida |
| Comportamento esperado | Sempre 409 |
| Impacto | Estabilidade |
| Solução proposta | Capturar `DataIntegrityViolationException` (ver BACK-009) |
| Contrato HTTP | 409 `CATEGORIA_DUPLICADA` |
| Testes necessários | Dois `POST` concorrentes com o mesmo nome e tipo |
| Dependências | BACK-009 |
| Risco de regressão | Baixo |

### BACK-011 · Lista de lançamentos sem paginação

| Campo | Informação |
| --- | --- |
| Prioridade | Média |
| Módulo | Lançamento |
| Problema | `LIMIT 500` fixo, sem total e sem página |
| Evidência | `J/domain/financas/lancamento/LancamentoRepository.java:93-94` |
| Comportamento atual | Com mais de 500 lançamentos no recorte, os excedentes somem sem aviso. O frontend só avisa quando recebe exatamente 500 |
| Comportamento esperado | Paginação explícita ou indicação de truncamento |
| Impacto | Integridade da informação exibida |
| Solução proposta | Parâmetros `page` e `size` (máximo 200) e cabeçalho `X-Total-Count`, ou envelope `{ itens, pagina, total }`. Manter a ordem atual com desempate por `id` para a paginação ser estável |
| Contrato HTTP | `GET …/lancamentos?mes=&imovelId=&page=0&size=100` (§3.6) |
| Testes necessários | 501 registros; página final; ordem estável com vencimentos iguais |
| Dependências | Repository e controller |
| Risco de regressão | Médio (formato de resposta, se usar envelope) |

### BACK-012 · Concorrência e envio duplicado

| Campo | Informação |
| --- | --- |
| Prioridade | Média |
| Módulo | Lançamento, conta, categoria |
| Problema | Sem controle otimista e sem idempotência |
| Evidência | `PUT` com DTO completo e `UPDATE … SET …` sem condição de versão (`LancamentoRepository.java:108-123`). Nenhum `@Version`, ETag ou chave de idempotência no código |
| Comportamento atual | Dois membros editando o mesmo lançamento: a última gravação apaga a anterior. Retentativas de rede no `POST` podem duplicar lançamentos (o frontend trava cliques duplos, mas não cobre retentativas) |
| Comportamento esperado | Conflito detectável (409 ou 412) e criação idempotente opcional |
| Impacto | Integridade financeira |
| Solução proposta | Usar `atualizado_em` (já existe) como versão: o cliente envia `If-Match` ou `versao` e o `UPDATE … WHERE atualizado_em = :versao` responde 409 `VERSAO_DESATUALIZADA` quando 0 linhas são afetadas. Cabeçalho opcional `Idempotency-Key` no `POST` (exige tabela nova, por isso é opcional) |
| Contrato HTTP | `PUT …/lancamentos/{id}` com `If-Match: "<atualizadoEm>"` → 409 ou 412 |
| Testes necessários | Dois `PUT` com a mesma versão (um 200 e um 409); `POST` repetido com a mesma chave (um registro) |
| Dependências | Repository. Migration só para idempotência |
| Risco de regressão | Médio |

### BACK-013 · Responsável sempre igual ao autor

| Campo | Informação |
| --- | --- |
| Prioridade | Baixa (depende de D8) |
| Módulo | Lançamento |
| Problema | `responsavel_usuario_id` recebe sempre o autor; não há campo para definir |
| Evidência | `J/domain/financas/lancamento/LancamentoRepository.java:69` (`:familiaId, :usuarioId, :usuarioId`) |
| Comportamento atual | A view `fin_vw_gastos_responsavel_mes` (`M/V5…sql`) atribui todo gasto a quem registrou |
| Comportamento esperado | Conforme D8: responsável escolhido entre membros ativos, ou manter o autor |
| Impacto | Precisão da divisão de gastos do casal |
| Solução proposta | Campo opcional `responsavelUsuarioId` no DTO de cadastro, validado como membro ativo (padrão = autor) |
| Contrato HTTP | `POST`/`PUT …/lancamentos` com `responsavelUsuarioId?` |
| Testes necessários | Responsável de outra família (400); inativo (400); padrão = autor |
| Dependências | BACK-006 (para o frontend listar membros) |
| Risco de regressão | Baixo |

### BACK-014 · Auditoria de alterações

| Campo | Informação |
| --- | --- |
| Prioridade | Baixa |
| Módulo | Lançamento |
| Problema | Registra o autor da criação e `atualizado_em`, mas não quem alterou |
| Evidência | `M/V4…sql:65-87` (sem `atualizado_por`). `LancamentoRepository.java:108-123` |
| Comportamento atual | Não se sabe quem mudou valor ou situação |
| Comportamento esperado | Pelo menos `atualizado_por_usuario_id`; idealmente um histórico |
| Impacto | Rastreabilidade entre membros do casal |
| Solução proposta | Migration nova adicionando `atualizado_por_usuario_id` (FK `fin_membro`), preenchido no `PUT` e no `/pagar`, e exposto no DTO |
| Contrato HTTP | `DadosDetalhamentoLancamento.atualizadoPorUsuarioId` |
| Testes necessários | `PUT` por outro membro atualiza o campo |
| Dependências | Migration nova (V8) |
| Risco de regressão | Baixo |

### BACK-015 · Regras de datas não definidas

| Campo | Informação |
| --- | --- |
| Prioridade | Baixa (depende de D4) |
| Módulo | Lançamento |
| Problema | Datas de pagamento futuras e combinações livres de competência e vencimento são aceitas |
| Evidência | `DadosPagamentoLancamento.java:7` (só `@NotNull`). `DadosCadastroLancamento` (sem `@PastOrPresent` em `efetivadoEm`) |
| Comportamento atual | É possível "pagar" com data futura |
| Comportamento esperado | Conforme D4 (por exemplo `efetivadoEm <= hoje` no fuso de negócio) |
| Impacto | Integridade |
| Solução proposta | Validação no service com `Clock` de Brasília (ver BACK-008) |
| Contrato HTTP | 400 com campo `efetivadoEm` ou `dataPagamento` |
| Testes necessários | Data de amanhã (400); hoje (200) |
| Dependências | BACK-008 |
| Risco de regressão | Baixo |

### BACK-016 · Categoria desativada sem reativação e nome bloqueado

| Campo | Informação |
| --- | --- |
| Prioridade | Baixa (depende de D9) |
| Módulo | Categoria |
| Problema | A categoria desativada não pode ser reativada e seu nome não pode ser reutilizado |
| Evidência | `M/V4…sql:39` (índice único sem `WHERE ativa`). `CategoriaService.java:121-133` (`existsByFamiliaIdAndTipoAndNomeIgnoreCase` inclui inativas). `:80-87` (PUT em inativa → 409). Sem endpoint de reativação |
| Comportamento atual | Desativou "Mercado" por engano: não há como voltar nem criar outra "Mercado" |
| Comportamento esperado | Conforme D9: reativar (`PATCH …/categorias/{id}/reativar`) ou permitir o nome repetido entre inativas |
| Impacto | UX |
| Solução proposta | Endpoint de reativação (sem migration), **ou** migration trocando o índice por `… WHERE ativa = true` |
| Contrato HTTP | `PATCH /familias/{familiaId}/financas/categorias/{id}/reativar` → 200 ou 409 se já existir ativa com o nome |
| Testes necessários | Reativar inativa (200); reativar com nome em uso (409); outra família (404) |
| Dependências | Opcional: migration |
| Risco de regressão | Baixo |

### BACK-017 · Decimal serializado como número JSON

| Campo | Informação |
| --- | --- |
| Prioridade | Baixa |
| Módulo | Transversal |
| Problema | `BigDecimal` sai como número JSON; clientes JavaScript comuns convertem para ponto flutuante |
| Evidência | Todos os DTOs com `BigDecimal` (resumo, conta, lançamento, imóvel); Jackson padrão |
| Comportamento atual | O frontend contorna lendo o texto-fonte do número (`JSON.parse` com `context.source`) |
| Comportamento esperado | Contrato que não dependa disso |
| Impacto | Manutenção e integração de outros clientes |
| Solução proposta | Opcional: serializar valores monetários como string (`"1234.50"`) com `@JsonFormat(shape = STRING)` ou um serializer global. **Exige ajuste coordenado no frontend** |
| Contrato HTTP | `"valor": "1234.50"` |
| Testes necessários | Serialização de `0.10`, `-150.75` e `12345678901.99` |
| Dependências | Coordenação com o frontend |
| Risco de regressão | Médio |

### BACK-018 · Mensagem de validação com erro de digitação

| Campo | Informação |
| --- | --- |
| Prioridade | Baixa |
| Módulo | Categoria |
| Problema | Mensagem "O nome da categorio é Obrigatório" |
| Evidência | `J/domain/financas/categoria/DadosAtualizacaoCategoria.java:8` |
| Comportamento atual | O texto aparece para o usuário (o frontend exibe `erros[].mensagem`) |
| Comportamento esperado | "O nome da categoria é obrigatório" |
| Impacto | UX |
| Solução proposta | Corrigir o texto |
| Contrato HTTP | — |
| Testes necessários | Teste do validador |
| Dependências | — |
| Risco de regressão | Baixo |

### BACK-019 · CORS para envio direto de documentos

| Campo | Informação |
| --- | --- |
| Prioridade | Baixa agora; Alta quando o módulo Documentos começar |
| Módulo | Documento / segurança |
| Problema | Sem configuração CORS na `main`. O envio de até 10 MB não cabe numa Vercel Function (limite de 4,5 MB) |
| Evidência | `J/infra/security/SecurityConfig.java:22-60` (sem `.cors(...)`). `application.properties` (`max-request-size=12MB`). Há alterações locais não enviadas em `SecurityConfig.java`, não auditadas |
| Comportamento atual | O envio de documentos fica bloqueado no frontend |
| Comportamento esperado | CORS restrito às origens autorizadas (produção e homologação), apenas para `POST /familias/*/documentos`, com `Authorization` e sem cookies |
| Impacto | Funcionalidade bloqueada |
| Solução proposta | `CorsConfigurationSource` com `allowedOrigins` explícitos (sem `*`), `allowedMethods=POST`, `allowedHeaders=Authorization, Content-Type` e `allowCredentials=false` |
| Contrato HTTP | Preflight `OPTIONS` 200 só para as origens listadas |
| Testes necessários | Origem autorizada (200 com cabeçalhos); não autorizada (sem `Access-Control-Allow-Origin`); preflight sem JWT não expõe dados |
| Dependências | Variável de ambiente com as origens |
| Risco de regressão | Baixo |

### BACK-020 · `vencimento` obrigatório no DTO e opcional no banco

| Campo | Informação |
| --- | --- |
| Prioridade | Baixa |
| Módulo | Lançamento |
| Problema | Divergência entre o DTO (`@NotNull`) e a tabela (`vencimento DATE` sem `NOT NULL`) |
| Evidência | `M/V4…sql:77`. `DadosCadastroLancamento` (`@NotNull LocalDate vencimento`) |
| Comportamento atual | A API exige; registros antigos ou inseridos fora da API podem não ter |
| Comportamento esperado | Regra única. O frontend já trata `vencimento` nulo como "não informado" |
| Impacto | Manutenção |
| Solução proposta | Definir se é obrigatório; se for, migration nova com `NOT NULL` após verificar os dados existentes |
| Contrato HTTP | — |
| Testes necessários | — |
| Dependências | Possível migration |
| Risco de regressão | Baixo |

### Verificado sem problema

- Validação de JWT: ES256, emissor e audiência `authenticated` (`application.properties`), API stateless e sem login
  por formulário (`SecurityConfig.java:22-60`).
- Rotas `/familias/{familiaId}/…` chamam `verificarAcesso` com vínculo **ativo** antes de consultar
  (`AutorizacaoFamiliaService.java:20-36`). Consultas de categoria, conta, lançamento e documento filtram por
  `familia_id`, e o detalhe de outra família responde 404.
- O lançamento valida a conta ativa da família, a categoria ativa do mesmo tipo e o imóvel vinculado à família
  (`LancamentoService.java:69-89`), e as FKs compostas em `fin_lancamento` reforçam isso (`M/V4…sql:65-100`).
- O detalhe de imóvel não autorizado responde 404, sem enumeração (`ImovelService.java:68-73`).
- Valores em `NUMERIC(14,2)` e `@Digits(12,2)`, sem perda no banco.

---

## 3. Contratos recomendados

Todos exigem `Authorization: Bearer <JWT do Supabase>`. Exemplos com dados **fictícios**.

### 3.1 `GET /familias/minhas` (BACK-001)

- **Autenticação**: JWT obrigatório. **Autorização**: implícita (só os vínculos do `sub`).
- **Parâmetros**: nenhum. Nunca aceitar ID de usuário vindo do cliente.
- **Saída**: `DadosFamiliaDoUsuario(UUID id, String nome, String papel)`, só com `ativo = TRUE`, ordenada por `nome`.
- **Respostas**: 200 (lista, possivelmente vazia) e 401.

```json
[
  { "id": "11111111-1111-4111-8111-111111111111", "nome": "Família Exemplo", "papel": "ADMIN" },
  { "id": "22222222-2222-4222-8222-222222222222", "nome": "Família dos Pais (fictícia)", "papel": "MEMBRO" }
]
```

### 3.2 `GET /familias/{familiaId}/imoveis` (BACK-003)

- **Autenticação**: JWT. **Autorização**: `verificarAcesso(familiaId, sub)`; sem vínculo ativo → 403.
- **Parâmetros**: `familiaId` (UUID).
- **Saída**: `DadosDetalhamentoImovel[]`, recomendado com `familiaId`.
- **Respostas**: 200, 401, 403 e 400 (UUID inválido).

```json
[{ "id": 7, "familiaId": "11111111-1111-4111-8111-111111111111", "descricao": "Apartamento fictício", "valorImovel": 350000.00 }]
```

### 3.3 `GET /familias/{familiaId}/membros` (BACK-006)

- **Autorização**: `verificarAcesso`. Retorna só membros da família consultada.
- **Saída**: `DadosMembroFamilia(UUID usuarioId, String nomeExibicao, String papel, boolean ativo)`. Sem e-mail.
- **Respostas**: 200, 401 e 403.

```json
[
  { "usuarioId": "aaaaaaaa-0000-4000-8000-000000000001", "nomeExibicao": "Pessoa A", "papel": "ADMIN", "ativo": true },
  { "usuarioId": "aaaaaaaa-0000-4000-8000-000000000002", "nomeExibicao": "Pessoa B", "papel": "MEMBRO", "ativo": true }
]
```

### 3.4 Conta com titular (BACK-007)

- `POST /familias/{familiaId}/financas/contas`: entrada `DadosCadastroConta` + `titularUsuarioId?` (UUID de membro
  ativo da família; padrão = autenticado). 400 se não for membro ativo.
- Saída `DadosDetalhamentoConta` + `titularUsuarioId`.

```json
{ "id": "d0000000-0000-4000-8000-000000000001", "nome": "Conta conjunta", "tipo": "CORRENTE",
  "saldoInicial": -150.75, "dataSaldoInicial": "2026-10-01", "ativa": true,
  "titularUsuarioId": "aaaaaaaa-0000-4000-8000-000000000002" }
```

### 3.5 Formato de erro (BACK-009)

`Content-Type: application/problem+json`, com `code` estável e `errors` por campo (o frontend já aceita `detail`,
`title`, `mensagem` e `erros[]`):

```json
{
  "type": "about:blank",
  "title": "Conflito",
  "status": 409,
  "detail": "Um lançamento cancelado não pode mudar de situação.",
  "code": "TRANSICAO_STATUS_INVALIDA",
  "errors": [{ "campo": "status", "mensagem": "Transição de CANCELADO para EFETIVADO não permitida" }]
}
```

Códigos sugeridos: `DADOS_INVALIDOS`, `CONTA_INATIVA`, `CATEGORIA_INCOMPATIVEL`, `IMOVEL_NAO_VINCULADO`,
`CATEGORIA_DUPLICADA`, `CATEGORIA_INATIVA`, `TRANSICAO_STATUS_INVALIDA`, `LANCAMENTO_JA_EFETIVADO`,
`IMOVEL_DUPLICADO`, `PERMISSAO_INSUFICIENTE`, `VERSAO_DESATUALIZADA`, `ARQUIVO_GRANDE_DEMAIS`, `ERRO_INTERNO`
(500, sem detalhes). 401 e 403 podem continuar sem corpo, porque o frontend já os trata.

### 3.6 Lançamentos paginados (BACK-011)

`GET /familias/{familiaId}/financas/lancamentos?mes=2026-11&imovelId=7&page=0&size=100`. Resposta com
`X-Total-Count: 734` (mantém o corpo como lista) **ou** envelope:

```json
{ "itens": [], "pagina": 0, "tamanho": 100, "total": 734 }
```

---

## 4. Plano de implementação

### 4.1 Decisões de negócio pendentes (proprietário)

| ID | Decisão | Afeta |
| --- | --- | --- |
| D1 | Lançamento CANCELADO pode ser reativado? Se sim, para PREVISTO apenas, e por qualquer membro ou só ADMIN? | BACK-002 |
| D2 | Lançamento EFETIVADO pode ter valor, conta ou tipo editados? Pode ser cancelado ou estornado? | BACK-002 |
| D3 | `/pagar` em lançamento já EFETIVADO: 409 ou idempotente (mesma data → 200; data diferente → 409)? | BACK-002 |
| D4 | Data de pagamento ou efetivação no futuro é permitida? | BACK-015 |
| D5 | Atualizar imóvel exige ADMIN, como o cadastro? | BACK-004 |
| D6 | Unicidade de imóvel: global (um imóvel real pertence a uma família) ou por família? Qual mensagem mostrar? | BACK-005 |
| D7 | Titular da conta: escolhido no cadastro? Pode mudar? Precisa guardar quem criou? | BACK-007 |
| D8 | Responsável do lançamento: escolhido pelo autor ou sempre o autor? | BACK-013 |
| D9 | Categoria desativada: reativação, reutilização do nome ou nenhuma das duas? | BACK-016 |
| D10 | Usuário com várias famílias: há família padrão? A seleção deve ser lembrada (o frontend guardaria só o ID, sempre revalidado pela API)? | BACK-001 |

### 4.2 Etapas (em ordem de dependência)

**Obrigatórias**

1. **BACK-001**: `GET /familias/minhas` com testes de autorização. Destrava a produção.
2. **BACK-009 (mínimo)**: handler para `DataIntegrityViolationException` (409) e `HttpMessageNotReadableException`
   (400), além de `code` nos `ResponseStatusException` de regra. Desbloqueia mensagens claras e resolve
   BACK-010.
3. **BACK-002**: depois de D1–D3, a tabela de transições e o `UPDATE` condicionado por situação.
4. **BACK-003**: `GET /familias/{familiaId}/imoveis`.
5. **BACK-004 / BACK-005**: depois de D5 e D6, a política de papel na atualização e a mensagem neutra (ou unicidade
   por família).

**Recomendadas**

6. **BACK-006**: membros e papéis (habilita BACK-013 e a autoria no frontend).
7. **BACK-008 / BACK-015**: `Clock` com fuso de negócio e regras de datas (D4).
8. **BACK-011**: paginação de lançamentos.
9. **BACK-012**: controle otimista por `atualizado_em`.
10. **BACK-007 / BACK-013**: titular e responsável (D7, D8).

**Opcionais**

11. BACK-014 (auditoria de alteração, migration V8), BACK-016 (reativação de categoria), BACK-017 (decimal como
    string, coordenado), BACK-018 (texto), BACK-019 (CORS, junto com o módulo Documentos), BACK-020.

---

## 5. Testes de aceitação

| Cenário | Requisição | Esperado |
| --- | --- | --- |
| Sem autenticação | `GET /familias/minhas` sem JWT | 401 |
| JWT inválido ou expirado | Qualquer rota | 401 |
| Sem vínculo | `GET /familias/minhas` | 200 `[]` |
| Sem vínculo | `GET /familias/{A}/financas/lancamentos` | 403 |
| Vínculo inativo | `GET /familias/minhas` | 200 sem a família |
| Vínculo inativo | `GET /familias/{A}/imoveis` | 403 |
| Administrador | `POST /familias/{A}/imoveis` | 201 |
| Membro comum | `POST /familias/{A}/imoveis` | 403 |
| Membro comum | `PATCH /imoveis/{id de A}` | conforme D5 (403 recomendado) |
| Acesso cruzado | Membro só de A chama `GET /familias/{B}/financas/categorias` | 403 |
| Acesso cruzado | Membro só de A chama `GET /familias/{A}/financas/lancamentos/{id de B}` | 404 |
| Acesso cruzado | Usuário de A e B chama `GET /familias/{A}/imoveis` | Só imóveis de A |
| Lançamento cancelado | `PATCH …/{id}/pagar` | 409 |
| Lançamento cancelado | `PUT` com `status=EFETIVADO` | 409 `TRANSICAO_STATUS_INVALIDA` |
| Lançamento cancelado | `PUT` com `status=PREVISTO` | conforme D1 |
| Lançamento efetivado | `PATCH …/pagar` com outra data | conforme D3 |
| Imóvel de outra família | `POST /familias/{A}/financas/lancamentos` com `imovelId` de B | 400 `IMOVEL_NAO_VINCULADO` |
| Conta de outra família | `POST …/lancamentos` com `contaId` de B | 400 `CONTA_INATIVA` (sem revelar existência) |
| Categoria de tipo diferente | `POST …/lancamentos` RECEITA com categoria DESPESA | 400 `CATEGORIA_INCOMPATIVEL` |
| Duplicidade concorrente | Dois `POST …/categorias` iguais em paralelo | 201 + 409 (nunca 500) |
| Edição concorrente | Dois `PUT` com a mesma versão | 200 + 409 `VERSAO_DESATUALIZADA` |
| Fuso | Conta sem data criada às 23h30 de Brasília | `dataSaldoInicial` = data de Brasília |
| Paginação | 501 lançamentos | Total 501, duas páginas |

---

## 6. Impacto no frontend

| Correção no backend | Ajuste no frontend |
| --- | --- |
| BACK-001 | Trocar `resolveFamilyContext` (`src/lib/family/context.ts`) para consultar `/familias/minhas`. Seleção automática com uma família e seletor com várias (o frontend guarda só o ID, sempre revalidado pela API). Liberar finanças em produção |
| BACK-002 | Ajustar `statusPermitidos`/`transicaoPermitida` (`src/features/financas/lancamentos.ts`) às decisões D1–D3. Ler o `code` do 409 |
| BACK-003 | Trocar `listarImoveisAutorizados` (`src/features/financas/api.ts`) por `/familias/{id}/imoveis` no filtro e no formulário de lançamentos. Base do módulo Imóveis |
| BACK-004 / BACK-006 | Mostrar ou desabilitar cadastro e edição de imóvel pelo papel. Nomes reais em autor e responsável (`LancamentoDetalhe`, `rotuloMembro`) |
| BACK-007 | Coluna de titular em `/financas/contas` e seletor de titular no cadastro |
| BACK-008 | Pode-se remover o envio explícito da data de hoje (manter não prejudica) |
| BACK-009 | Mensagens por `code` em `actionErrorFromApi` (`src/lib/actions/result.ts`), substituindo as mensagens genéricas por operação |
| BACK-011 | Paginação na lista de lançamentos (hoje: aviso ao atingir 500) |
| BACK-012 | Enviar `If-Match` no `PUT` e tratar 409 de versão com "recarregar e revisar" |
| BACK-013 | Campo de responsável no formulário de lançamento |
| BACK-016 | Ação "Reativar" em categorias desativadas (hoje não são listadas) |
| BACK-017 | Ler decimais como string (simplifica `parseJsonPreservingNumbers`) |
| BACK-019 | Habilitar o envio de documentos direto do navegador para o Spring (módulo Documentos) |
