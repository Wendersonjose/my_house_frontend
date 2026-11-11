# Checklist de homologação manual

Roteiro para o proprietário validar o frontend contra a API real. **Não contém credenciais.** Use apenas contas e
dados de teste; as operações de escrita (seção C) devem ser feitas numa família de teste, nunca com o imóvel real
ou com lançamentos verdadeiros.

Antes de começar:

- [ ] Preview da Vercel (ou `npm run dev` com `.env.local` do projeto) apontando para o Supabase e o Railway reais.
- [ ] Duas contas de teste no Supabase: **A** (ADMIN de uma família de teste) e **B** (MEMBRO dessa família e, se
      possível, ADMIN de uma segunda família de teste). Uma conta **C** sem vínculo ativo.
- [ ] Nenhuma dessas contas com acesso à família real, se a homologação for de escrita.

Marque cada item e anote o que divergir (tela, ação, mensagem exibida). Não copie tokens nem dados pessoais para as
anotações.

## A. Autenticação e família

- [ ] Sem sessão, abrir `/painel` leva ao login e, depois de entrar, volta para `/painel`.
- [ ] Conta **A**: a família é selecionada sozinha; o nome aparece no cabeçalho; Configurações mostra o papel
      "Administrador".
- [ ] Conta **B** (duas famílias): as telas pedem a escolha; só aparecem as famílias da conta; escolher uma carrega os
      dados dela; trocar em Configurações volta ao painel com os dados da outra; nenhum dado da família anterior
      continua visível.
- [ ] Conta **C**: painel, finanças, pagamentos e documentos mostram "Nenhuma família vinculada"; nenhuma lista
      aparece.
- [ ] Sair e entrar com outra conta no mesmo navegador não reaproveita a família da conta anterior.
- [ ] Deixar a sessão expirar (ou revogar no Supabase) e recarregar: aparece "Sua sessão expirou", sem erro genérico.

## B. Leitura (sem alterar dados)

- [ ] `/imoveis`: lista os imóveis das famílias da conta, com valores em R$ e áreas em m².
- [ ] `/imoveis/{id}`: detalhe completo; com a conta **B**, o botão Editar não aparece e o motivo é explicado.
- [ ] `/financas/categorias` e `/financas/contas`: listas da família selecionada.
- [ ] `/financas/lancamentos`: filtros de competência (API) e de tipo, situação, conta e categoria (locais); valores
      exatos, sem arredondamento.
- [ ] `/pagamentos`: vencidos, a vencer e histórico de efetivados batem com os lançamentos.
- [ ] `/painel`: métricas, gráfico mensal e próximos vencimentos batem com os lançamentos; nada de saldo bancário.
- [ ] `/documentos`: lista e detalhe; "Baixar arquivo" baixa o arquivo original como anexo.
- [ ] Download de um arquivo **maior que 4,5 MB** já existente: confirmar se a Vercel entrega o arquivo completo
      (o repasse é em streaming, mas o limite de resposta da plataforma precisa ser homologado).
- [ ] Trocar o UUID de família ou de lançamento na URL por um de outra família: a tela mostra acesso negado ou "não
      encontrado", sem exibir dados.

## C. Escrita (somente em família de teste)

- [ ] Categoria: criar, tentar duplicar (mensagem de duplicidade), renomear e desativar com confirmação.
- [ ] Conta: criar com saldo inicial negativo e conferir o valor exato.
- [ ] Lançamento: criar receita e despesa; editar um previsto; abrir um efetivado e um cancelado e confirmar que não
      oferecem edição nem pagamento.
- [ ] Pagamento: registrar o pagamento de um previsto pela tela de Pagamentos; ele passa para o histórico e o painel
      atualiza.
- [ ] Imóvel (conta **A**): cadastrar um imóvel fictício e editar um campo. Com a conta **B**, confirmar que cadastro e
      edição ficam bloqueados.
- [ ] Documento: enviar PDF pequeno vinculado a um imóvel e outro a um lançamento; tentar arquivo acima de 4 MB
      (bloqueado no navegador); editar tipo e descrição; excluir com confirmação.

## D. Pendências do backend a reconferir

Estas regras **não** são garantidas pela API publicada; o site as aplica, mas uma chamada direta à API ainda as
contorna (ver `PENDENCIAS_INTEGRACAO_BACKEND.md`):

- [ ] `PUT` de lançamento efetivado ou cancelado é aceito pela API (BACK-002).
- [ ] `PATCH …/pagar` de lançamento já efetivado regrava a data em vez de responder 409 (BACK-002).
- [ ] `PATCH /imoveis/{id}` aceita membro sem papel ADMIN (BACK-004).

## Resultado

| Seção | Aprovada | Observações |
| --- | --- | --- |
| A. Autenticação e família | ☐ | |
| B. Leitura | ☐ | |
| C. Escrita | ☐ | |
| D. Pendências do backend | ☐ | |
