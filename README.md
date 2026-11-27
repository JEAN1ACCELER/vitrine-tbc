# Raiz · Vitrine de Turismo de Base Comunitária

Portal de experiências e reservas para comunidades, guias e operadores locais. Inclui controle de capacidade por roteiro/data, composição dinâmica de preço, registro de sinal e painel financeiro.

## Requisitos

- Node.js 20 ou superior
- PostgreSQL 14 ou superior

## Configuração

1. Crie um banco PostgreSQL chamado `vitrine_tbc`.
2. Copie `.env.example` para `.env` e ajuste `DATABASE_URL` e `ADMIN_TOKEN`.
3. Na pasta do projeto, execute `npm install` e depois `npm start`.
4. Acesse `http://localhost:3000`.

Na primeira inicialização, o servidor cria as tabelas, índices e quatro roteiros de exemplo. A criação é idempotente; roteiros já cadastrados não são sobrescritos.

## Fluxos disponíveis

- A vitrine apresenta e filtra roteiros; o formulário calcula total e sinal de 30%, incluindo transporte e alimentação opcionais.
- A disponibilidade é consultada para cada data. A reserva revalida o limite dentro de uma transação PostgreSQL com bloqueio por roteiro e dia, evitando ultrapassar a capacidade em pedidos simultâneos.
- A área da comunidade usa `ADMIN_TOKEN` para consultar totais, registrar manualmente sinais recebidos, cancelar reservas e gerenciar roteiros.
- O CRUD de roteiros permite cadastrar, listar, editar, desativar e reativar experiências. Desativar retira o roteiro da vitrine sem apagar reservas históricas; a capacidade não pode ser reduzida abaixo de reservas já registradas.
- A API administrativa de roteiros usa `GET` e `POST /api/admin/tours`, `PUT` e `DELETE /api/admin/tours/:id`, além de `PATCH /api/admin/tours/:id/status` para reativar. Todas exigem o cabeçalho `x-admin-token`.
- O sinal não é cobrado automaticamente: a confirmação do pagamento é feita pela comunidade.

## Próximos passos para produção

Configure HTTPS, faça backup periódico do PostgreSQL, use uma chave administrativa forte e adicione autenticação individual para cada comunidade. Para cobrança online, integre um provedor de pagamentos e confirme o pagamento por webhook; não marque pagamentos como recebidos sem confirmação do provedor.