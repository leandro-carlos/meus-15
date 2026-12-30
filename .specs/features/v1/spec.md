# Especificação v1

Fonte: ../../../../docs/referencia.md. Este arquivo indexa requisitos sem substituir os detalhes da fonte.

| ID | Requisito | Aceite principal |
|---|---|---|
| AUTH | Proprietário único, sessão privada, sem registro público | Login/logout; cookie HttpOnly; CSRF; Argon2id; rate limit; anexos recusados sem sessão |
| P01 | Festa e contagem regressiva | Nome/data editáveis, cadastro inicial vazio |
| P02–P03 | Tema centralizado, claro/escuro/automático | Todos os status têm texto; preferência persistida |
| P04 | Categorias opcionais | CRUD, filtro Sem categoria, desvínculo ao excluir |
| P05–P06 | Fornecedores independentes | CRUD, campos opcionais validados, ações de contato, criação rápida |
| P07 | Itens unificados | Quantidade × unitário, original preservado, serviço/produto, vínculos opcionais |
| P08 | Quatro modalidades | À vista, automático, personalizado, sem programação; remover só vencimento |
| P09 | Uma transação, várias parcelas | 120000 em 3×50000 → saldos 0/0/30000; soma da distribuição igual ao pagamento |
| P10–P11 | Método opcional e crédito exclusivo | Integral na compra ou parcelas quitadas, sem duplicidade |
| P12–P13 | Descontos e acréscimos | Original preservado, proposta proporcional/últimas editável, pagos preservados |
| P14 | Cancelamento e devoluções reais | Parcelas canceladas sem aviso; perda=pago−devolvido, fora dos totais ativos |
| P15 | Correções e exclusão lógica | Histórico anterior e anexos preservados; recálculo |
| P16 | Excedente confirmado | Exigir motivo/confirmação; ajuste e pagamento atômicos; saldo nunca negativo |
| P17–P18 | Anexos privados | Vários arquivos; imagem/PDF/HEIF; limites; prévia; original de documento preservado; progresso; renomear/excluir |
| P19 | Avisos | 7 dias padrão; saldo parcial; 6 estados; datas no fuso aprovado |
| P20 | Dashboard configurável | Financeiro, compromissos, contagens e quatro gráficos; ocultar não altera cálculos |
| INTEGRITY | Transações e repetição segura | Bloqueio do item, chave idempotente, rollback em falha e concorrência |

## Regras complementares aprovadas

Desconto abaixo do pago é rejeitado. Alterações de quantidade após pagamento serão bloqueadas para preservar original; renegociar por ajustes. Parcelas sem data depois das datadas, desempate por ordem. Periodicidades semanais, quinzenais e mensais, com fim de mês ajustado ao último dia válido. Totais mensais usam vencimentos daquele mês, atrasados em indicador separado. Gastos por categoria representam contratado ativo. Datas sem vencimento não entram em previsão mensal. Cota global e quantidade de arquivos não serão inventadas; limites individuais do MD são obrigatórios.

## Limites documentados da implementação

Quantidade e valor unitário são imutáveis após a criação, inclusive antes do primeiro pagamento. A edição mantém os demais dados disponíveis, e alterações financeiras usam os ajustes com histórico. Anexos excluídos são ocultados, mas seus originais continuam no armazenamento privado e no total de bytes para auditoria. Armazenamento local privado foi escolhido entre as propostas do MD; publicação e restauração de backup não fazem parte da verificação local concluída.
