# Vitrine Digital e Agendamento de Turismo de Base Comunitária

**Instituição:** [Nome da instituição]  
**Curso/Componente curricular:** Programação Web  
**Professor:** Antonio Alberto  
**Estudante:** [Nome do(a) estudante]  
**Cidade:** [Cidade]  
**Ano:** 2026

Trabalho acadêmico apresentado à disciplina de Programação Web, sob orientação do Professor Antonio Alberto.

## Resumo

Este trabalho apresenta o desenvolvimento de uma aplicação web para divulgar experiências de Turismo de Base Comunitária (TBC) e organizar reservas em roteiros locais. A proposta responde à necessidade de comunidades, guias e operadores independentes de apresentar seus serviços, consultar a disponibilidade por data e acompanhar a quantidade de visitantes. O sistema foi implementado com HTML, CSS e JavaScript no cliente, Node.js e Express na camada de aplicação e PostgreSQL para persistência. A plataforma disponibiliza roteiros de trilha, pesca esportiva, vivência comunitária e passeio fluvial; calcula valores considerando transporte e alimentação opcionais; aplica um sinal de 30% ao total; e registra reservas com validação transacional da capacidade diária. A área da comunidade oferece operações CRUD para roteiros e gestão de reservas. Os testes realizados confirmaram a apresentação dos roteiros, o cálculo do pacote, a gravação e o cancelamento de reservas, além das operações de criação, edição, desativação e reativação de roteiros.

**Palavras-chave:** Turismo de Base Comunitária; aplicação web; reserva; PostgreSQL; capacidade de visitação.

## 1 Introdução

O turismo de base comunitária organiza experiências turísticas a partir da participação de moradores e prestadores locais. Atividades como trilhas, pesca esportiva, passeios fluviais e vivências culturais dependem de divulgação adequada e de organização da visitação. Quando esses processos ocorrem sem ferramentas integradas, torna-se mais difícil apresentar os roteiros, controlar reservas por data e compor o preço de cada pacote.

Como resposta, foi desenvolvida uma vitrine digital que reúne experiências e permite solicitar reservas. A aplicação também fornece um painel para a comunidade cadastrar roteiros, acompanhar reservas e consultar valores relacionados às atividades.

## 2 Problema e justificativa

Comunidades ribeirinhas, guias independentes e operadores locais podem ter experiências relevantes, mas nem sempre dispõem de uma presença digital que organize catálogo, agenda e limite de visitantes. A falta de controle por data pode causar concentração de visitantes acima da capacidade definida para um roteiro.

A solução proposta centraliza a apresentação dos roteiros e verifica a disponibilidade antes de registrar cada solicitação. A composição do pacote considera opções de transporte e alimentação, enquanto o cadastro dos roteiros mantém informações de preço, duração, localização e capacidade diária.

## 3 Objetivos

### 3.1 Objetivo geral

Desenvolver uma aplicação web para divulgar experiências de TBC, receber solicitações de reserva e apoiar a gestão de roteiros e da visitação diária.

### 3.2 Objetivos específicos

- Apresentar e filtrar roteiros turísticos por categoria.
- Consultar a quantidade de vagas disponíveis por roteiro e data.
- Calcular o preço do pacote com opções de transporte e alimentação.
- Registrar solicitações de reserva e o valor correspondente ao sinal.
- Oferecer operações de cadastro, consulta, edição e desativação de roteiros.
- Permitir o acompanhamento administrativo das reservas e dos sinais registrados.

## 4 Metodologia

O trabalho foi conduzido por etapas. Primeiro, foram identificadas as necessidades do fluxo turístico: catálogo, consulta de disponibilidade, composição do preço, registro da reserva e gestão comunitária. Em seguida, foi estruturado o modelo relacional e implementada a API para comunicação entre a interface e o PostgreSQL. Por fim, foram realizadas verificações automatizadas dos endpoints e testes de interação no navegador.

O desenvolvimento utiliza tecnologias web de ampla aplicação: HTML para estruturação do conteúdo, CSS para apresentação responsiva e JavaScript para interação no navegador (MDN WEB DOCS, s.d.). No servidor, Node.js executa a aplicação e Express organiza as rotas HTTP (NODE.JS, s.d.; EXPRESS, s.d.). Os dados persistentes são armazenados em tabelas relacionais PostgreSQL (POSTGRESQL GLOBAL DEVELOPMENT GROUP, s.d.).

## 5 Requisitos funcionais

1. Listar roteiros ativos com categoria, descrição, localização, duração, imagem, preço e capacidade.
2. Filtrar os roteiros por categoria.
3. Consultar a disponibilidade para uma data selecionada.
4. Calcular o valor total a partir do preço por pessoa, número de visitantes e adicionais escolhidos.
5. Registrar uma solicitação de reserva com os dados do visitante.
6. Calcular o sinal correspondente a 30% do valor total.
7. Exibir resumo de reservas e valores no painel comunitário.
8. Criar e editar roteiros, incluindo preços adicionais e capacidade diária.
9. Desativar e reativar roteiros sem apagar o registro associado às reservas anteriores.
10. Registrar o recebimento do sinal ou cancelar uma reserva.

## 6 Arquitetura e tecnologias

A aplicação segue uma arquitetura cliente-servidor. O navegador carrega a página estática e envia solicitações HTTP à API. O servidor valida os dados recebidos, executa consultas parametrizadas e interage com o PostgreSQL por meio do pacote `pg`.

| Camada | Tecnologia | Responsabilidade |
| --- | --- | --- |
| Interface | HTML, CSS e JavaScript | Vitrine, filtros, formulários, cálculo de valores e painel |
| Servidor | Node.js e Express | Rotas HTTP, validações e regras de negócio |
| Persistência | PostgreSQL | Cadastro de roteiros e armazenamento das reservas |

O banco possui as tabelas `tours` e `reservations`. A primeira armazena as informações comerciais e a capacidade diária dos roteiros. A segunda registra visitante, data, quantidade de pessoas, composição do preço, sinal e situação da reserva. Uma chave estrangeira relaciona cada reserva ao roteiro correspondente.

## 7 Implementação

### 7.1 Vitrine e composição do pacote

A página inicial apresenta quatro roteiros de exemplo e filtros por tipo de experiência. No formulário de reserva, o valor por pessoa é recalculado quando transporte fluvial ou alimentação regional são selecionados. O total considera o número de visitantes, e o sistema apresenta o sinal estimado de 30%.

### 7.2 Reservas e capacidade diária

Antes de confirmar a solicitação, a API consulta a capacidade do roteiro na data escolhida. O processo de gravação é executado em uma transação e obtém um bloqueio associado ao roteiro e à data. Com isso, pedidos simultâneos são revalidados antes de efetivar a reserva. Reservas canceladas deixam de ocupar vagas.

### 7.3 Operações CRUD de roteiros

O painel permite criar, consultar, editar, desativar e reativar roteiros. A desativação altera o estado de publicação, mantendo o registro no banco. Ao editar a capacidade, a aplicação recusa valores menores que a quantidade já reservada em qualquer data. Roteiros ativos aparecem na vitrine pública; roteiros desativados permanecem disponíveis no painel para reativação.

### 7.4 Gestão de reservas

O painel apresenta reservas futuras, quantidade de visitantes, valor do sinal e situação do pagamento. A comunidade pode registrar manualmente o recebimento ou cancelar a reserva. A aplicação calcula e registra valores, mas não processa pagamentos eletrônicos.

## 8 Testes e resultados

Foram realizados testes HTTP e de interface com uma instância PostgreSQL local. A verificação contemplou o carregamento da página e dos arquivos estáticos, listagem de roteiros, consulta de disponibilidade, cálculo de preço com adicionais, registro e cancelamento de reserva.

Também foi testado o ciclo CRUD: requisição administrativa sem chave, criação, edição, tentativa de reduzir a capacidade abaixo de uma reserva existente, desativação, retirada da vitrine e reativação do roteiro. As operações produziram os resultados esperados. Os registros temporários criados durante os testes foram removidos ao final.

## 9 Considerações finais

O projeto reúne divulgação, solicitação de reservas e gestão de roteiros em uma única aplicação. O controle de capacidade por data e a composição dinâmica dos pacotes atendem aos principais requisitos funcionais definidos para o cenário de TBC. A implementação também oferece uma base para evoluções, como integração com meios de pagamento, notificações e cadastro de múltiplas comunidades.

Como limitações, os roteiros apresentados inicialmente são dados de exemplo, as imagens são carregadas de URLs externas e o pagamento do sinal é acompanhado manualmente. A implantação em uma comunidade requer substituir os dados demonstrativos pelas informações reais de operação.

## Referências

EXPRESS. **Express: web framework para Node.js**. Disponível em: <https://expressjs.com/>. Acesso em: 27 nov. 2026.

MDN WEB DOCS. **HTML: HyperText Markup Language**. Disponível em: <https://developer.mozilla.org/pt-BR/docs/Web/HTML>. Acesso em: 27 nov. 2026.

MDN WEB DOCS. **CSS: Cascading Style Sheets**. Disponível em: <https://developer.mozilla.org/pt-BR/docs/Web/CSS>. Acesso em: 27 nov. 2026.

NODE.JS. **Documentação do Node.js**. Disponível em: <https://nodejs.org/docs/latest/api/>. Acesso em: 27 nov. 2026.

POSTGRESQL GLOBAL DEVELOPMENT GROUP. **Documentação do PostgreSQL**. Disponível em: <https://www.postgresql.org/docs/current/>. Acesso em: 27 nov. 2026.