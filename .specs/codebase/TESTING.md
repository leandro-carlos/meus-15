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

## Resultado final — 2026-12-30

- `npm run typecheck`: passou nos três workspaces.
- `npm run build`: passou; Vite mantém um aviso de tamanho para o bloco inicial de aproximadamente 503 kB (162 kB gzip). Rotas são carregadas sob demanda, e somente as fontes latinas usadas são incluídas.
- `npm test`: 43 testes passaram, sem exclusão ou skip: 28 de regras/schemas compartilhados, 12 de API com PostgreSQL real e 3 de entrada/arquivos no frontend.
- `npm run test:e2e`: quatro fluxos Chromium passaram. Cobrem distribuição única de R$ 1.200 em três parcelas, remoção do vencimento, correção/exclusão lógica, preservação e proteção do comprovante, renegociação, cancelamento/devolução, configurações persistidas, filtros, fornecedor rápido, crédito exclusivo e acréscimo confirmado.
- Reexecução focada do fluxo de celular passou após ajustar a captura. Asserts verificam os três totais e o título dos próximos compromissos dentro de 844 px, controles de gráfico com ao menos 44 px e expansão/recolhimento da lista completa de vencimentos.
- Capturas atuais em `.impeccable/review`: desktop 1440 px, celular 390 px, claro e escuro. Dados sintéticos ficam apenas em `meus15_browser_test`.
- Revisão visual final: `ship` no Verdict Pass das três correções do dashboard; não representa revisão visual de todas as telas. O detector executado uma vez retornou `[]`; login também passou pelo `first-viewport` em desktop e celular.

Os testes de arquivos incluem HEIC real preenchido até 14 MB, prévia WebP e original byte a byte, rejeição de PDF de 21 MB e formatos forjados. Testes de banco cobrem repetição concorrente, chave alterada, rollback, titularidade, CSRF e revogação da sessão.

## Limites da verificação

Refinamento de contatos em 2026-12-30: `contacts.spec.ts` observado falhando antes da implementação e passando após a mudança. Verifica SVGs Instagram/WhatsApp/Pix/cópia, perfil informado como @usuário ou URL, telefone e links correspondentes, cópia da chave exata e chave longa sem overflow no celular, nos detalhes e na lista de fornecedores. Typecheck e build do frontend passaram. Capturas: `.impeccable/review/contacts-desktop.png` e `contacts-mobile.png`. As redes externas não foram abertas; dados sintéticos permaneceram no banco de testes.

O mesmo teste foi ampliado para a confirmação de Pix em toast: posição inferior direita, preservação da posição dos valores na página, fechamento manual e automático, nova cópia e erro de clipboard. Nova execução RED→GREEN e build/typecheck passaram; nenhuma biblioteca adicional foi instalada para o toast.

Não houve publicação, teste de restauração de backup, teste de carga nem validação em iPhone físico/Safari. O modo escuro e o layout móvel foram exercitados no Chromium. Os testes não inserem dados no banco real. A criação administrativa da conta está no README; o proprietário real foi configurado posteriormente por solicitação do usuário.
