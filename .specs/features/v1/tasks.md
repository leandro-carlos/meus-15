# Plano de execução

Status: concluído. Implementação, gates e documentação visual finalizados. Ferramentas autorizadas no pedido: tlc-spec-driven, impeccable, frontend-design e find-skills; shell, patches, documentação oficial, Vitest e Playwright. Delegação de execução conforme tlc-spec-driven.

## Dependências e validação

| Tarefa | Entrega | Depende de | Teste/gate | Granularidade | Dependência confere |
|---|---|---|---|---|---|
| T1 | Configurar workspaces e serviços locais | — | npm install, workspaces | configuração coesa | sim |
| T2 | Contratos Zod compartilhados | T1 | typecheck | contrato único | sim |
| T3 | Motor financeiro do agregado | T2 | Vitest: distribuição, ajustes, cancelamento, correção, calendário | módulo único | sim |
| T4 | Persistência PostgreSQL e migração | T2 | integração banco real | módulo único | sim |
| T5 | Sessão privada e comando proprietário | T4 | integração login/logout/CSRF | módulo coeso | sim |
| T6 | Rotas de cadastro e finanças | T3,T5 | integração idempotência e rollback | módulo API | sim |
| T7 | Anexos privados e prévias | T5,T6 | integração conteúdo/limite/acesso | módulo único | sim |
| T8 | Definir direção visual | confirmação produto | escolha na página impeccable | contrato visual | sim |
| T9 | Tema e navegação privada | T8,T2 | build, navegador | shell único | sim |
| T10 | Tela de login | T9,T5 | navegador | componente único | sim |
| T11 | Painel e gráficos | T9,T6 | navegador | tela única | sim |
| T12 | Lista e formulário de itens | T9,T6 | navegador cadastro/filtros | fluxo coeso | sim |
| T13 | Detalhes e operações financeiras | T12 | navegador pagamento/distribuição | fluxo coeso | sim |
| T14 | Cadastro de fornecedores e categorias | T9,T6 | navegador | tela de cadastros | sim |
| T15 | Preferências e configuração | T9,T6 | navegador persistência | tela única | sim |
| T16 | Instruções de execução e recuperação | T1–T15 | executar comandos e gates | documento operacional | sim |

## Correspondência com a matriz

T2/T3: unitário. T4–T7: integração real. T9–T15: navegador. T1/T8/T16: configuração/documentação. Testes acompanham os módulos que verificam. Não executar testes de banco compartilhado em paralelo.

Requisitos: T1/T4/T5 AUTH e INTEGRITY; T2/T3/T6 P04–P16/P19/P20; T7 P17/P18; T8–T15 P01–P20.

## Entrega verificada

T1–T16 implementados. Resultado dos gates, limites e evidências em `.specs/codebase/TESTING.md`. A criação do proprietário real é administrativa e permanece para o usuário, conforme o procedimento seguro do README. Publicação e restauração não foram executadas. Commits agrupam entregas coerentes de fundação, regras, API, interface/testes e documentação.
