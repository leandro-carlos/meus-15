# Meus 15

Aplicação privada que substitui a planilha financeira de uma única festa. Entregar frontend e backend integrados com PostgreSQL, mantendo rastreabilidade ao MD fornecido em docs/referencia.md.

## Metas

- Registrar contratação, programação, distribuição de pagamento, renegociação e cancelamento com totais consistentes.
- Manter comprovantes e histórico acessíveis somente ao proprietário autenticado.
- Executar no computador e celular com temas centralizados.

## Stack

Node.js 24 LTS, TypeScript, npm workspaces; React, Vite, Material UI, React Hook Form, Zod e TanStack Query; Fastify, pg, Argon2id e PostgreSQL; armazenamento privado local controlado pela API.

## Limites

Escopo P01–P20, ampliado pelo usuário em 2026-12-30 para exportação da lista filtrada de serviços e produtos em PDF e Excel (.xlsx). Fora: múltiplas festas, perfis adicionais, importação, pagamentos bancários, e-mail, PWA e offline. A exportação não inclui anexos nem histórico de movimentações. Sem acesso público ou publicação autorizada.
