# Arquitetura

## Fronteiras

- apps/web: React, rotas privadas, formulários, tema, API mesma origem via /api/v1.
- apps/api: Fastify, sessão revogável, validação Zod, regras financeiras, transações pg, arquivos privados.
- packages/shared: schemas e tipos de entrada; centavos inteiros e datas YYYY-MM-DD.
- PostgreSQL: proprietário, sessão, festa/preferências, categorias, fornecedores e agregados financeiros versionados por item. Operações no agregado sob SELECT FOR UPDATE; pagamentos, parcelas, histórico e ajustes persistem atomicamente.
- Arquivos: metadados no banco, nomes aleatórios no diretório privado; conteúdo acessível apenas por rota autenticada. Sharp para imagens e prévias; originais de documentos preservados.

## Contrato de API

Prefixo /api/v1. Sessão GET/POST/DELETE /sessao. /festa, /preferencias; /categorias e /fornecedores CRUD. /itens lista e CRUD; GET /itens/:id agrega parcelas, pagamentos, ajustes, cancelamento e devoluções. /itens/:id/parcelas PUT; /itens/:id/parcelas/:parcelaId/vencimento DELETE. POST /itens/:id/pagamentos; PATCH/DELETE /pagamentos/:id. POST /itens/:id/ajustes; /cancelamento; /devolucoes. /dashboard, /avisos. /anexos multipart e GET/PATCH/DELETE /anexos/:id; GET /anexos/:id/conteudo.

## Segurança

Segredos somente servidor. Cookie aleatório HttpOnly/SameSite Strict, Secure em produção, hash de sessão em PostgreSQL, expiração e revogação. Verificar Origin em mutações e token CSRF de sessão. Parametrização SQL, validação na entrada e titularidade. Não devolver mensagens internas do banco. Idempotência nas mutações financeiras e no envio de anexo. Arquivos fora do webroot, verificar assinatura e limites, nomes independentes do nome original.
