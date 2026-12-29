# Verificação

## Matriz

| Camada | Tipo | Paralelo |
|---|---|---|
| Núcleo financeiro | Vitest unitário | Sim |
| API, sessão, anexos e transações | Fastify inject + PostgreSQL real | Não, banco isolado de testes |
| Interface e fluxos | Playwright em desktop/mobile | Não, conta e banco de teste isolados |
| Configuração e tema | TypeScript + build + inspeção renderizada | Sim |

## Gates

Quick: npm test. Build: npm run typecheck e npm run build. Full: testes unitários + integração PostgreSQL + navegador. Nenhum teste pode ser excluído ou enfraquecido para passar. Dados de teste ficam em banco próprio e nunca em dados reais.
