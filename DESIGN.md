---
name: "Meus 15"
description: "Álbum de memórias para organizar as finanças de uma festa de 15 anos."
colors:
  plum: "#713b51"
  on-plum: "#ffffff"
  rose-ground: "#fbf7f8"
  paper: "#ffffff"
  rose-rail: "#f0e0e6"
  ink: "#402d37"
  muted-ink: "#735e69"
  rose-line: "#e6d8df"
  rose-hover: "#f6eaef"
  success: "#326248"
  error: "#a6323d"
  warning: "#92520f"
  info: "#345e8d"
  financial-paid-bg: "#e5f1e8"
  financial-paid-fg: "#2c6542"
  financial-undated-bg: "#efebed"
  financial-undated-fg: "#66535e"
  financial-overdue-bg: "#fbe5e8"
  financial-overdue-fg: "#a12d3e"
  financial-today-bg: "#fff0dc"
  financial-today-fg: "#8b4c0d"
  financial-soon-bg: "#fbf4d9"
  financial-soon-fg: "#766015"
  financial-open-bg: "#e9f0fa"
  financial-open-fg: "#345e8d"
  financial-cancelled-bg: "#efebed"
  financial-cancelled-fg: "#66535e"
  chart-1: "#713b51"
  chart-2: "#b57a91"
  chart-3: "#6b897d"
  chart-4: "#aa8e55"
  chart-5: "#898cae"
  chart-6: "#ae7963"
  dark-plum: "#e8b6cb"
  dark-on-plum: "#35202b"
  dark-rose-ground: "#1d161c"
  dark-paper: "#2a2028"
  dark-rose-rail: "#35242f"
  dark-ink: "#f3e4ec"
  dark-muted-ink: "#c8acbb"
  dark-rose-line: "#503c49"
  dark-rose-hover: "#412e3b"
  dark-success: "#afd5b9"
  dark-error: "#ffadb8"
  dark-warning: "#e8c080"
  dark-info: "#abc7ef"
  dark-financial-paid-bg: "#203c2c"
  dark-financial-paid-fg: "#b7ddc4"
  dark-financial-undated-bg: "#3b3038"
  dark-financial-undated-fg: "#d0bdc8"
  dark-financial-overdue-bg: "#4b2632"
  dark-financial-overdue-fg: "#ffb5c0"
  dark-financial-today-bg: "#49351d"
  dark-financial-today-fg: "#f2cc98"
  dark-financial-soon-bg: "#403b20"
  dark-financial-soon-fg: "#e4d589"
  dark-financial-open-bg: "#24374d"
  dark-financial-open-fg: "#b4d0f7"
  dark-financial-cancelled-bg: "#3b3038"
  dark-financial-cancelled-fg: "#d0bdc8"
  dark-chart-1: "#e8b6cb"
  dark-chart-2: "#bc88a1"
  dark-chart-3: "#96b7a7"
  dark-chart-4: "#d4bc80"
  dark-chart-5: "#b0b3d7"
  dark-chart-6: "#dca58b"
typography:
  h1: {"fontFamily":"Marcellus, serif","fontSize":"clamp(1.8rem, 2.7vw, 2.5rem)","fontWeight":400,"lineHeight":1.25,"letterSpacing":"-0.025em"}
  h2: {"fontFamily":"Marcellus, serif","fontSize":"1.65rem","fontWeight":400,"lineHeight":1.35}
  h3: {"fontFamily":"\"Nunito Sans\", sans-serif","fontSize":"1.2rem","fontWeight":650,"lineHeight":1.4}
  h4: {"fontFamily":"\"Nunito Sans\", sans-serif","fontSize":"1.1rem","fontWeight":650,"lineHeight":1.235}
  body1: {"fontFamily":"\"Nunito Sans\", sans-serif","fontSize":"1rem","fontWeight":400,"lineHeight":1.6}
  body2: {"fontFamily":"\"Nunito Sans\", sans-serif","fontSize":".875rem","fontWeight":400,"lineHeight":1.6}
  button: {"fontFamily":"\"Nunito Sans\", sans-serif","fontSize":"0.9375rem","fontWeight":650,"lineHeight":1.75,"letterSpacing":0}
rounded:
  control: "10px"
  panel: "14px"
  chip: "20px"
spacing:
  unit: "8px"
components:
  button-primary: {"backgroundColor":"{colors.plum}","textColor":"{colors.on-plum}","typography":"{typography.button}","rounded":"{rounded.control}","padding":"6px 20px"}
  button-outlined: {"textColor":"{colors.plum}","typography":"{typography.button}","rounded":"{rounded.control}","padding":"5px 20px"}
  button-text: {"textColor":"{colors.plum}","typography":"{typography.button}","rounded":"{rounded.control}","padding":"6px 20px"}
  input-outlined: {"typography":"{typography.body1}","rounded":"{rounded.control}","width":"100%"}
  navigation-active: {"backgroundColor":"{colors.plum}","textColor":"{colors.on-plum}","rounded":"{rounded.control}","padding":"13px 15px"}
  chip-paid: {"backgroundColor":"{colors.financial-paid-bg}","textColor":"{colors.financial-paid-fg}","rounded":"{rounded.chip}"}
  panel: {"backgroundColor":"{colors.paper}","rounded":"{rounded.panel}","padding":"26px"}
  contracted-summary: {"backgroundColor":"{colors.plum}","textColor":"{colors.on-plum}","rounded":"{rounded.panel}","padding":"20px"}
  section-tab: {"typography":"{typography.button}","height":"48px"}
---

# Design System: Meus 15

## Overview

**Creative North Star: "Álbum de memórias"**

O planejamento financeiro cabe em um álbum bem cuidado: delicadeza na aparência, precisão nas parcelas e valores. O fundo rosa quase branco, a navegação rosa fosco e os contornos suaves organizam superfícies claras, enquanto ameixa identifica ações e o total contratado.

Marcellus dá voz aos títulos e à marca; Nunito Sans mantém controles e números legíveis. O álbum aparece nas divisões, abas e relações entre contratado e pago, sem ornamentos de festa. O tema escuro conserva a hierarquia por meio de superfícies ameixa escuras e acento rosa claro.

**Key Characteristics:**

- Superfícies planas e contornos suaves, sem sombras.
- Títulos Marcellus; controles e números Nunito Sans.
- Ameixa para ação e destaque; situações financeiras com texto e cor.
- Mesmos recursos em telas grandes e pequenas; movimento breve e reduzível.

## Colors

Rosa delicado e ameixa formam a identidade; verde, vermelho, âmbar e azul preservam significados financeiros. Tokens sem prefixo descrevem o tema claro; dark- descreve o escuro.

### Primary

Plum identifica a ação principal, a navegação ativa e o total contratado; on-plum fornece seu contraste.

### Neutral

Rose-ground é o fundo geral, paper recebe o conteúdo, rose-rail sustenta o menu, ink e muted-ink estabelecem hierarquia de texto, rose-line separa superfícies e rose-hover marca o hover da navegação.

| Token | Claro | Escuro (dark-) |
| --- | --- | --- |
| plum | #713b51 | #e8b6cb |
| on-plum | #ffffff | #35202b |
| rose-ground | #fbf7f8 | #1d161c |
| paper | #ffffff | #2a2028 |
| rose-rail | #f0e0e6 | #35242f |
| ink | #402d37 | #f3e4ec |
| muted-ink | #735e69 | #c8acbb |
| rose-line | #e6d8df | #503c49 |
| rose-hover | #f6eaef | #412e3b |
| success | #326248 | #afd5b9 |
| error | #a6323d | #ffadb8 |
| warning | #92520f | #e8c080 |
| info | #345e8d | #abc7ef |

Success, error, warning e info são os papéis de feedback do MUI. Os pares financial abaixo são específicos para situações financeiras; undated e cancelled compartilham aparência neutra, mas mantém rótulos diferentes.

| Situação | Claro: fundo / texto | Escuro: fundo / texto |
| --- | --- | --- |
| paid | #e5f1e8 / #2c6542 | #203c2c / #b7ddc4 |
| undated | #efebed / #66535e | #3b3038 / #d0bdc8 |
| overdue | #fbe5e8 / #a12d3e | #4b2632 / #ffb5c0 |
| today | #fff0dc / #8b4c0d | #49351d / #f2cc98 |
| soon | #fbf4d9 / #766015 | #403b20 / #e4d589 |
| open | #e9f0fa / #345e8d | #24374d / #b4d0f7 |
| cancelled | #efebed / #66535e | #3b3038 / #d0bdc8 |

Os seis tokens chart-1 a chart-6 são usados ciclicamente nos gráficos; dark-chart-1 a dark-chart-6 são os equivalentes escuros. As variáveis CSS --surface, --ground, --rail, --ink, --muted, --line, --accent, --on-accent, --hover e --chart-1 a --chart-6 recebem o tema ativo. As rampas do sidecar são sínteses OKLCH para exploração visual; não são tokens implementados.

**The Financial Meaning Rule.** Use os pares semânticos financial para situações e sempre mostre o rótulo; a cor sozinha não comunica vencimento ou quitação.

## Typography

**Display Fonts:** Marcellus, serif, peso 400. **Body Fonts:** "Nunito Sans", sans-serif. Main.tsx importa arquivos locais Nunito Sans 400/600/700 e Marcellus 400. Não há família mono. Alguns controles declaram 650, entre os pesos carregados; isso não representa um arquivo adicional.

### Hierarchy

- **Display / h1:** clamp(1.8rem, 2.7vw, 2.5rem), peso 400, altura 1.25, tracking -0.025em. Título da página.
- **Headline / h2:** 1.65rem, peso 400, altura 1.35. Seções e diálogos.
- **Title / h3:** 1.2rem, peso 650, altura 1.4. Estados vazios e títulos menores.
- **Title / h4:** 1.1rem, peso 650, altura herdada 1.235.
- **Body / body1:** 1rem, peso 400, altura 1.6. Texto e entrada.
- **Body / body2:** .875rem, peso 400, altura 1.6. Contexto e rótulos.
- **Label / button:** 0.9375rem, peso 650, altura 1.75, tracking 0; sem caixa alta forçada.

A marca usa Marcellus 32px, tracking -1px, e complemento Nunito Sans itálico de 17px. A frase de acesso usa clamp(36px, 4vw, 58px), reduzida a 32px no móvel. Valores do resumo usam peso 700 e tamanhos responsivos de 1.25rem a 2.2rem. Números são tabulares. Não há razão modular imposta: a hierarquia é explícita.

**The Two Voices Rule.** Reserve Marcellus para títulos e marca; valores, controles e texto corrido usam Nunito Sans e números tabulares.

## Layout

A unidade do tema é 8px; componentes também usam frações dessa unidade e valores CSS explícitos. O menu lateral mede 244px com padding 36px 24px. O corpo cresce até 1440px, centralizado, com padding lateral de 44px e inferior de 56px. O cabeçalho mede 105px e deixa 38px até o conteúdo.

Em até 1050px, menu e padding lateral do corpo passam a 220px e 28px. Em até 800px, o menu é recolhido, o corpo recebe 20px e o cabeçalho mede 64px com margem inferior de 20px. Formulários passam de duas colunas com gap 22px para uma com gap 20px; tabelas de itens cedem lugar a cartões. O utilitário CSS .panel usa padding 26px, reduzido a 20px no móvel.

Layouts sx usam os breakpoints MUI xs 0px, sm 600px, md 900px, lg 1200px e xl 1536px, que coexistem com as consultas CSS de 800px e 1050px. No resumo móvel, contratado ocupa toda a largura e os outros dois valores ficam em duas colunas. Em md as três colunas usam 1.3fr 1fr 1fr. Os painéis principais usam uma coluna e passam a 1.4fr 1fr em lg, alinhados pelo topo.

## Elevation & Depth

O sistema é plano: fundo, navegação e papel criam camadas tonais; contornos de 1px separam superfícies.

**Shadow Vocabulary:** box-shadow: none para todos os níveis 0–24 do MUI. Paper recebe elevation 0 e background-image none; Button recebe disableElevation.

**The Album Surface Rule.** Separe as superfícies por fundo, contorno e espaço; os 25 níveis de sombra do tema permanecem em none.

O conteúdo entra uma vez por página com translateY(6px) até 0 em 0.35s e cubic-bezier(0.16, 1, 0.3, 1). Botões preservam a transição nativa MUI de 250ms, cubic-bezier(0.4, 0, 0.2, 1), para cores e contornos. Prefers-reduced-motion desativa animações, transições e rolagem suave globalmente.

## Shapes

Control (10px) arredonda campos e botões; panel (14px) define Paper e painéis; chip (20px) forma cápsulas na altura pequena nativa. Contornos rosados de 1px fazem a separação. Círculos aparecem nas marcas de legenda e no gráfico circular. O foco global usa contorno de 3px no acento com afastamento de 3px.

## Components

**Buttons — ações familiares e calmas.** Contained, outlined e text usam cantos de 10px, altura mínima 44px e padding horizontal 20px; o padding vertical nativo é 6px em contained/text e 5px em outlined. Contained usa acento/on-accent e primary.dark no hover (rgb(79, 41, 56) no claro; rgb(162, 127, 142) no escuro). Outlined/text recebem overlay do acento com opacidade 0.04 no claro e 0.08 no escuro. Foco usa o contorno global; active preserva a resposta nativa MUI, sem elevação. Disabled usa action.disabled e action.disabledBackground do modo ativo; ações destrutivas usam error. IconButton tem mínimos de 44px nos dois eixos.

**Inputs — formulário direto.** TextField é fullWidth, outlined e small; FormControl é fullWidth e small. Cantos de 10px e texto body1. Hover e foco reforçam o contorno nativo, erro usa error e texto auxiliar, disabled preserva os tokens de ação do modo ativo. Rótulos persistentes acompanham as entradas.

**Navigation — índice do álbum.** Links usam padding 13px 15px, gap interno 12px, altura mínima 48px, peso 600 e raio 10px. Hover usa --hover; ativo usa --accent/--on-accent inclusive no hover. Foco usa o contorno global. No móvel o menu é recolhido. Abas de seção mantém mínimo de 48px, peso 650, rótulos sem transformação de caixa e indicador ativo MUI.

**Chips — situação escrita.** StatusChip é small, peso 650, raio 20px e par financial correspondente. É rótulo estático, sem estados artificiais de botão.

**Cards and panels — folhas de conteúdo.** Paper outlined usa paper, contorno divider de 1px e raio 14px. Panel do Dashboard tem padding 20px em xs e 28px em md, título h2, descrição body2 e 24px até o conteúdo. O utilitário CSS .panel usa 26px/20px. Superfícies estáticas não recebem hover ou active. Diálogos têm maxWidth sm, título Marcellus e ações com padding 24px e gap 8px.

**Contracted summary — assinatura do álbum.** Total contratado combina acento, contraste, valor em peso 700 e barra contínua do percentual pago. Padding de 20px em xs e 28px em md. A barra usa primary.light com preenchimento onPrimary. Os outros totais usam papel e contorno.

**Progressive details — informação por escolha.** Compromissos mostram três registros inicialmente; botão nativo alterna a lista completa com aria-expanded e aria-controls. Gráficos oferecem valores em tabela via details; summary tem mínimo de 44px e padding vertical 12px. Estados vazios usam título h3, explicação secundária e ação real.

## Do's and Don'ts

### Do:

- **Do** use ameixa nas ações principais e no destaque contratado, com o par on-plum para o texto.
- **Do** use control (10px) em campos e botões e panel (14px) em superfícies de conteúdo.
- **Do** keep o foco visível com contorno de 3px e afastamento de 3px e os botões com altura mínima de 44px.
- **Do** show situações financeiras com rótulo e par de cores do tema ativo.
- **Do** preserve formulários móveis em uma coluna e ofereça os valores dos gráficos em tabela.

### Don't:

- **Don't** add ornamentos de festa ou registros inventados para preencher estados vazios.
- **Don't** add sombras aos componentes: o tema usa none em todos os níveis.
- **Don't** use Marcellus nos valores financeiros ou controles.
- **Don't** retain deslocamentos ou transições quando prefers-reduced-motion: reduce estiver ativo.
