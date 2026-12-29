# Meus 15 — Organização financeira da festa de 15 anos

**Nome provisório** · Especificação consolidada após 20 perguntas · Versão 1.1

Este documento reúne o levantamento inicial e as escolhas da entrevista. As seções 1 a 6 descrevem o escopo adotado. As seções seguintes distinguem propostas de implementação, exemplos de aceite e decisões pendentes. A aplicação ainda não foi implementada.

## 1. Objetivo e acesso

Substituir a planilha de Excel por uma aplicação web para uma única festa. O proprietário poderá consultar quanto contratou, quanto pagou, o que ainda vence e onde encontrar cada contato ou documento. Os cadastros começam do zero.

- Um único usuário com acesso completo por e-mail e senha. Sem cadastro público ou recuperação de senha na aplicação.
- Mesmas informações e ações no computador e no celular, incluindo captura e envio de arquivos.
- A aplicação registra transações já realizadas. O usuário efetua pagamentos fora dela.
- Ficam fora da primeira versão a gestão de várias festas, perfis de familiares ou fornecedores, importação da planilha, orçamento máximo, lembretes por e-mail e comparação de fotos com a entrega no dia do evento.

### Festa e aparência

- **P01 · B** — Exibir nome da aniversariante, data da festa e contagem regressiva na tela inicial.
- **P02 · B + C** — Combinar elegância e delicadeza com uma interface moderna e minimalista. Usar tons pastel, tipografia suave, espaços generosos e referências discretas aos 15 anos. A paleta final continua em aberto.
- **P03 · D** — Permitir alternar entre claro, escuro e automático. O modo automático acompanha o dispositivo. Salvar a preferência.

Centralizar cores, tipografia, espaçamentos, bordas, sombras e estilos dos componentes. Os componentes consomem o tema, sem cores fixas locais. Cada tema deve definir cores semânticas para as situações financeiras, preservar o contraste e acompanhar a cor com texto. Uma troca de paleta deve dispensar alterações nas telas.

## 2. Cadastros

### P04 · C — Categorias opcionais

Oferecer categorias iniciais e permitir criar, editar, excluir e filtrar. Serviços e produtos podem ficar **Sem categoria** e devem ser localizáveis por esse filtro. A lista sugerida inclui alimentação, decoração, entretenimento, vestuário, beleza, audiovisual, espaço e papelaria. A lista definitiva e a exclusão de categorias em uso aguardam validação.

### P05 · C e P06 · A — Fornecedores

O cadastro é independente. Um fornecedor pode atender vários itens. O vínculo é opcional e o usuário pode criar um fornecedor durante o cadastro de um item.

| Campo | Regra ou ação |
| --- | --- |
| Nome do fornecedor ou empresa | Único campo obrigatório |
| Pessoa de contato | Responsável do fornecedor, não um familiar |
| Telefone ou WhatsApp | Ligar ou abrir conversa |
| E-mail | Abrir o aplicativo de e-mail |
| Instagram | Abrir perfil |
| CPF ou CNPJ | Aplicar máscara e validação |
| Endereço | Opcional |
| Chave Pix | Permitir copiar |
| Observações | Texto livre |

Aplicar máscaras e validações adequadas aos campos preenchidos. Disponibilizar as ações rápidas quando houver dados correspondentes.

### P07 · A — Cadastro unificado

Neste documento, “item” significa um serviço ou produto contratado.

| Campo | Regra |
| --- | --- |
| Tipo e nome | Obrigatórios. Escolher Serviço ou Produto |
| Descrição e observações | Opcionais, em campos distintos |
| Categoria e fornecedor | Vínculos opcionais e independentes |
| Quantidade | Obrigatória, inicialmente 1 |
| Valor unitário | Obrigatório |
| Valor original | Calculado pela quantidade multiplicada pelo valor unitário |
| Data de contratação ou compra | Opcional |
| Data prevista de execução ou entrega | Opcional |

Exemplo de compra sem fornecedor cadastrado — 150 lembrancinhas a R$ 12,00 geram um total de R$ 1.800,00.

## 3. Parcelas e pagamentos

### P08 · A — Quatro modalidades

| Modalidade | Funcionamento |
| --- | --- |
| À vista | Uma parcela e opção de registrar o pagamento imediatamente |
| Parcelamento automático | Informar quantidade, primeiro vencimento e periodicidade. Gerar datas e valores |
| Parcelamento personalizado | Definir valores e datas individualmente, inclusive entrada e parcelas sem data |
| Sem programação definida | Informar o valor contratado, registrar pagamentos parciais e organizar as parcelas depois |

Todas aceitam pagamentos parciais e comprovantes opcionais. Uma parcela tem valor previsto, vencimento opcional, pagamentos vinculados, total pago e saldo calculados. O contrato determina a dívida. O parcelamento organiza sua quitação.

**Remover vencimento** é o texto exato da ação. Ela limpa somente a data. Preserva parcela, valor previsto, saldo, pagamentos, comprovantes e total contratado. A parcela deixa de gerar alertas de prazo.

### P09 · D — Um pagamento para várias parcelas

1. Informar valor e data do pagamento realizado para o item.
2. Sugerir a distribuição entre as parcelas abertas, priorizando os vencimentos mais antigos.
3. Mostrar quanto será aplicado a cada parcela e o saldo resultante. Permitir ajustes manuais antes da confirmação.
4. Confirmar uma única transação com seus comprovantes. A soma distribuída deve corresponder ao pagamento.
5. Atualizar histórico, saldos, avisos e totais da festa.

Exemplo de um único Pix de R$ 1.200,00 para três parcelas de R$ 500,00, em ordem de vencimento.

| Parcela | Valor aplicado | Saldo após confirmação |
| --- | ---: | ---: |
| 1 | R$ 500,00 | R$ 0,00 |
| 2 | R$ 500,00 | R$ 0,00 |
| 3 | R$ 200,00 | R$ 300,00 |

O total pago aumenta em R$ 1.200,00 uma única vez, independentemente do número de parcelas ou anexos.

### P10 · B e P11 · C — Forma de pagamento e cartão

A forma de pagamento é opcional. Oferecer Pix, dinheiro, cartão de crédito, cartão de débito, boleto bancário, transferência bancária e outros.

Para cada compra no crédito, escolher entre contabilizar o valor integral na compra ou acompanhar as parcelas mensais e contabilizar somente as quitadas. Uma compra de R$ 3.000,00 em dez vezes pode gerar R$ 3.000,00 pagos imediatamente ou dez parcelas de R$ 300,00. Os dois tratamentos são mutuamente exclusivos.

## 4. Alterações e integridade financeira

### P12 · C e P13 · D — Renegociação

Preservar o valor original. Registrar múltiplos descontos e acréscimos com data, valor e motivo. Recalcular o valor final e sugerir a redistribuição da diferença proporcionalmente entre parcelas pendentes ou nas últimas parcelas abertas. O usuário escolhe o método e pode editar a proposta antes de confirmar. Preservar pagamentos realizados e validar os totais.

| Cálculo para um item ativo | Fórmula |
| --- | --- |
| Valor final contratado | Valor original + acréscimos − descontos |
| Pago | Soma dos pagamentos válidos, considerando a versão atual de cada um |
| Saldo do item | Valor final contratado − pago |
| Saldo da parcela | Valor previsto − soma das partes dos pagamentos válidos aplicadas a ela |

Quando o valor integral estiver programado, a soma das parcelas, inclusive quitadas, deve coincidir com o valor final. Nunca somar pagamentos e distribuições para obter o total pago.

**Exemplo** — R$ 10.000,00 originais, desconto de R$ 500,00 e adicional de R$ 800,00 resultam em R$ 10.300,00 contratados. Com R$ 4.000,00 pagos, restam R$ 6.300,00.

### P14 · C — Cancelamento

Preservar o histórico, cancelar as parcelas que deixarem de ser devidas, encerrar seus avisos e registrar devoluções integrais ou parciais efetivamente recebidas. Contabilizar o prejuízo e atualizar o painel. Não acompanhar promessas de devolução futura.

Se foram pagos R$ 1.000,00 e o fornecedor devolveu R$ 600,00, o prejuízo é R$ 400,00. Uma devolução integral zera a perda. Sem devolução, a perda corresponde aos R$ 1.000,00 pagos. A apresentação desses valores nos totais gerais ainda requer definição.

### P15 · C — Correção e exclusão de pagamentos

Permitir edição com histórico de data e valores anteriores. A exclusão é lógica. O registro e seus comprovantes permanecem no histórico, mas o pagamento excluído deixa de participar dos cálculos. Recalcular as parcelas afetadas, os saldos e os alertas. Corrigir um erro de digitação é diferente de registrar uma devolução real.

### P16 · C — Pagamento excedente

Se o saldo for R$ 500,00 e o pagamento informado for R$ 600,00, mostrar a diferença de R$ 100,00. Oferecer o registro desse valor como acréscimo, exigindo confirmação e justificativa. Registrar o ajuste no histórico antes de concluir o pagamento. Sem confirmação, impedir o lançamento excedente. Não gerar saldo negativo.

## 5. Documentos e fotos

### P17 · A — Vínculos e ações

| Registro | Arquivos vinculados |
| --- | --- |
| Serviço ou produto | Contrato, orçamento, nota fiscal, cupom fiscal, foto de referência e outros documentos |
| Pagamento | Comprovantes de pagamento |
| Devolução | Comprovantes de devolução |

O termo “NFC” do levantamento inicial se refere a cupom fiscal. Fotos documentam o que foi contratado. Cada registro aceita múltiplos arquivos, com descrição opcional por arquivo. Permitir captura pela câmera, seleção pela galeria ou gerenciador de arquivos, visualização interna de imagens e PDFs, download, renomeação e exclusão.

### P18 · B — Formatos e limites por arquivo

| Tipo | Extensões | Máximo |
| --- | --- | ---: |
| Imagens | JPG, JPEG, PNG, WebP | 10 MB |
| Fotos de iPhone | HEIC, HEIF | 15 MB |
| Documentos | PDF | 20 MB |

Validar formato e tamanho antes do envio. Mostrar progresso e o espaço utilizado nas configurações. Compactar fotos de referência automaticamente. Converter HEIC e HEIF para visualização no navegador. Manter os originais dos documentos e comprovantes, inclusive quando houver uma cópia para visualização. Armazenar em armazenamento privado sob controle da API Node.js, com metadados no PostgreSQL.

## 6. Avisos e dashboard

### P19 · E — Avisos internos

A antecedência é configurável, começa em **7 dias** e fica salva no PostgreSQL pela API. Considerar apenas o saldo restante de parcelas parcialmente pagas. Excluir das cobranças as obrigações canceladas.

| Situação | Regra | Cor de referência |
| --- | --- | --- |
| Quitada | Saldo zerado, independentemente da data | Verde |
| Sem vencimento | Saldo positivo sem data, sem alerta | Cinza |
| Atrasada | Saldo positivo e data anterior a hoje | Vermelho |
| Vence hoje | Saldo positivo e data igual a hoje | Laranja |
| Próxima do vencimento | Data futura dentro da antecedência e saldo positivo | Amarelo |
| Em aberto | Data futura além da antecedência e saldo positivo | Azul |

### P20 · D — Dashboard personalizável

Disponibilizar todas as seções abaixo. O proprietário escolhe **quais indicadores e gráficos aparecem**. Ocultar um indicador altera somente a apresentação, preservando dados e cálculos.

| Seção | Conteúdo disponível |
| --- | --- |
| Resumo financeiro | Total contratado, total pago, saldo a pagar, percentual pago com barra de progresso, totais de descontos, acréscimos e prejuízos com cancelamentos |
| Compromissos financeiros | Valores atrasados, vencendo hoje, a pagar no mês atual e no próximo mês, lista de próximos vencimentos |
| Contratações | Quantidades de serviços, produtos, fornecedores, contratações quitadas, pendentes e canceladas |
| Gráficos | Gastos por categoria em rosca, pagamentos mensais em barras, evolução do total pago e previsão de pagamentos futuros |

Para itens ativos, somar os valores finais contratados e os pagamentos válidos. O saldo geral corresponde à diferença entre contratado e pago. O percentual é o total pago dividido pelo contratado, multiplicado por 100, quando o denominador for positivo. Parcelas sem data continuam no saldo, sem atribuição artificial a um mês.

## 7. Organização proposta das telas

| Tela | Conteúdo e ações principais |
| --- | --- |
| Login | E-mail, senha e ação de entrar |
| Início | Nome, data, contagem regressiva, painel configurável, avisos e acesso à lista |
| Serviços e produtos | Tabela no computador e cartões sugeridos no celular. Exibir item, contato, telefone, contratado, pago e saldo. Filtrar por categoria, inclusive sem categoria |
| Cadastro e edição | Dados do item, fornecedor opcional com criação rápida, modalidade e prévia de parcelas |
| Detalhes | Contato, valores, parcelas, remoção de vencimento, pagamentos, histórico, ajustes, cancelamento, devoluções e anexos |
| Registrar pagamento | Valor, data, forma opcional, distribuição editável, comprovantes e confirmação |
| Fornecedores e categorias | Manutenção dos cadastros e acesso aos itens vinculados |
| Configurações | Dados da festa, tema, prazo dos avisos, visibilidade do dashboard e armazenamento usado |

Fluxo habitual — entrar, conferir os vencimentos, abrir um item, registrar o pagamento, conferir a distribuição e anexar comprovantes. Ao concluir, os totais atualizados devem aparecer tanto nos detalhes quanto no painel.

## 8. Arquitetura e modelo de dados

**Tecnologias indicadas pelo proprietário** — React, React Hook Form e Material Design no frontend, backend próprio em Node.js e banco PostgreSQL. O React não possui canal LTS oficial. Para atender à intenção de estabilidade, recomenda-se usar a versão estável mais recente compatível no início do desenvolvimento e fixar as dependências. Usar Node.js LTS no servidor e nas ferramentas de desenvolvimento.

**Proposta técnica** — Aplicação React com TypeScript e Vite, React Router para navegação, Zod para validação e TanStack Query para consultas e atualização de dados. Usar Material UI para React com ThemeProvider e createTheme, seguindo o Material Design 2. A biblioteca web original foi arquivada. Centralizar o tema em src/theme/ com colors.ts, typography.ts, spacing.ts, shadows.ts, components.ts e index.ts. Usar Controller e useFieldArray do React Hook Form para campos controlados e parcelas dinâmicas.

Referências — [Material Design 2 para web](https://m2.material.io/develop/web), [guia inicial](https://m2.material.io/develop/web/getting-started), [repositório original](https://github.com/material-components/material-components-web), [Material UI](https://mui.com/material-ui/) e [versões do React](https://react.dev/versions).

### Backend próprio em Node.js

O React envia requisições HTTPS à API. O servidor autentica o proprietário, valida os dados, aplica as regras financeiras e consulta o PostgreSQL. Somente o backend recebe as credenciais do banco e dos arquivos.

**Implementação sugerida** — Uma API REST em TypeScript com Fastify, organizada por módulos. Usar o driver pg com pool de conexões, consultas parametrizadas e migrações SQL versionadas. Publicar frontend e API na mesma origem, encaminhando /api/v1 ao processo Node.js.

| Rotas sugeridas sob /api/v1 | Responsabilidade |
| --- | --- |
| POST /sessao, GET /sessao, DELETE /sessao | Entrar, consultar sessão e sair |
| /festa, /preferencias | Consultar e atualizar dados da festa, tema, avisos e painel |
| /categorias, /fornecedores, /itens | Consultar, cadastrar e editar registros |
| /itens/{id}/parcelas | Programar e revisar parcelas. Remover vencimento define a data como nula |
| /itens/{id}/pagamentos, /pagamentos/{id} | Registrar, consultar, corrigir e excluir logicamente com histórico |
| /itens/{id}/ajustes, /itens/{id}/cancelamento, /itens/{id}/devolucoes | Renegociar, cancelar e registrar valores recebidos |
| /anexos, /anexos/{id}/conteudo | Gerenciar metadados, receber e servir arquivos privados |
| /dashboard, /avisos | Calcular indicadores e filtrar vencimentos conforme as preferências |

### Entidades propostas no PostgreSQL

| Entidade | Dados e relações principais |
| --- | --- |
| Usuário | Identificador, e-mail único e hash da senha |
| Sessões | Usuário, hash do identificador de sessão, expiração e revogação |
| Festa e preferências | Referência ao proprietário, nome da aniversariante, data, tema, antecedência e identificadores dos indicadores visíveis |
| Categorias e fornecedores | Cadastros independentes, cada um vinculado a zero ou mais itens |
| Itens | Tipo, campos do cadastro, modalidade, valor original, situação e referências opcionais a fornecedor e categoria |
| Parcelas | Item, ordem, valor previsto, vencimento opcional e indicação de cancelamento |
| Pagamentos | Item, data, valor, forma opcional e data de exclusão lógica |
| Distribuições | Pagamento, parcela do mesmo item e valor aplicado. Permite vários pagamentos por parcela e várias parcelas por pagamento |
| Histórico de pagamentos | Versões anteriores, distribuição anterior, operação e data da alteração |
| Ajustes | Item, tipo de ajuste, valor, motivo e data |
| Cancelamentos e devoluções | Item cancelado e registros de valores efetivamente devolvidos |
| Anexos | Caminho privado, nome, descrição, tipo, formato, tamanho e vínculo exclusivo com item, pagamento ou devolução |

Para itens sem programação, sugere-se criar internamente uma parcela única sem vencimento. O usuário pode pagar sem cadastrar parcelas. Ao definir o cronograma, preservar a parte paga e distribuir apenas o saldo restante.

### Segurança e consistência recomendadas

- Criar o proprietário por comando administrativo único, sem rota de cadastro. Usar Argon2id para senhas, limitar tentativas de login e armazenar sessões revogáveis no PostgreSQL. Enviar identificador aleatório em cookie HttpOnly, Secure e SameSite. Proteger alterações contra CSRF e invalidar a sessão ao sair.
- Verificar a sessão e a titularidade dos registros em cada operação privada. Usar credenciais de banco com privilégios mínimos e restringir o acesso de rede ao servidor.
- Sugestão para anexos — armazenamento de objetos privado compatível com S3. A API valida o conteúdo e o tamanho, gera uma chave de arquivo independente do nome original e entrega o conteúdo somente após autorização. Registrar no banco as chaves do original e da prévia.
- Armazenar valores monetários em centavos inteiros e vencimentos como datas de calendário. Calcular totais a partir dos registros válidos.
- Validar no banco os valores, vínculos e saldos. Gravar pagamento, distribuição e eventual acréscimo em uma transação. Identificar tentativas repetidas para impedir duplicidade.
- Validar arquivos também no servidor. Se o envio falhar após salvar um pagamento, repetir apenas o envio. Planejar cópias de segurança do banco e dos arquivos.
- Para cada lançamento, bloquear o item durante a transação no PostgreSQL, reler o saldo e verificar a distribuição. Usar uma chave de idempotência única por proprietário. Desfazer toda a operação financeira em caso de erro.
- Hospedar a API em ambiente com suporte a Node.js e configurar segredos fora do código. Aplicar migrações antes da publicação e testar a restauração de dados e arquivos.

## 9. Cenários de aceite

| Ação | Resultado esperado |
| --- | --- |
| Criar produto sem fornecedor e sem categoria | Salvar e localizar pelo filtro Sem categoria |
| Alterar a paleta central e alternar temas | Componentes e situações financeiras seguem o tema, mantendo rótulos legíveis |
| Pagar R$ 1.200,00 em três parcelas de R$ 500,00 | Registrar uma transação, duas quitações e R$ 300,00 de saldo |
| Remover a data da parcela restante | Manter R$ 300,00 no saldo e remover o alerta, sem perder comprovantes |
| Reduzir três parcelas abertas de R$ 2.000,00 em R$ 600,00 no total | Oferecer três de R$ 1.800,00 ou duas de R$ 2.000,00 e a última de R$ 1.400,00, com edição manual |
| Corrigir R$ 1.500,00 para R$ 150,00 e depois excluir o pagamento | Contar apenas R$ 150,00 após a correção e zero após excluir. Manter histórico e comprovantes |
| Anexar HEIF de 14 MB como comprovante e PDF de 21 MB | Exibir prévia do HEIF e preservar original. Recusar o PDF antes do envio |
| Alterar antecedência de 7 para 15 dias | Parcela aberta que vence em 10 dias entra nos avisos |
| Ocultar o gráfico de rosca | Demais indicadores e valores permanecem intactos |
| Solicitar um anexo após sair da conta | A API recusa o acesso ao arquivo privado |
| Repetir o envio de um pagamento com a mesma chave após falha de rede | Há um único lançamento e uma única distribuição de valores |
| Falhar ao gravar a distribuição após confirmar um acréscimo por pagamento excedente | A transação é revertida, sem pagamento ou acréscimo parcial |

## 10. Decisões ainda abertas

| Tema | O que falta definir |
| --- | --- |
| Cancelamentos | Como exibir perdas e devoluções no contratado, pago, percentual e gráficos. Evitar contar a perda duas vezes ou manter dívida cancelada |
| Renegociação | Como tratar desconto que reduza o contrato abaixo do valor já pago e mudanças de quantidade após pagamentos |
| Distribuição | Prioridade de parcelas sem data, desempate, arredondamento e periodicidades disponíveis |
| Exclusão | Regras para itens, fornecedores, parcelas e categorias com vínculos. Sugestão para categorias em uso — preservar os itens como Sem categoria |
| Dashboard | Indicadores iniciais, persistência da seleção, conceito de gasto por categoria, tratamento de atrasados nos totais mensais e fuso horário |
| Arquivos | Limite de quantidade, cota global e política de remoção de comprovantes históricos |
| Operação | Criação inicial da conta, hospedagem, bibliotecas complementares e estratégia de backup |

Calendário de pagamentos, instalação como PWA, uso offline e exportações foram mencionados como possibilidades. Permanecem sem aprovação de escopo.
