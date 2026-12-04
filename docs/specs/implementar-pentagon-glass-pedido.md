<!-- Texto do dono (2026-12-02), com os valores de exemplo da Meta trocados por marcadores [assim] para não publicar dado pessoal. A pasta templates_v1 é referencia_design/templates. Em navegação vale o adendo do PR #34. -->

# Pentagon Glass: redesign completo do Pentagon

Você está no projeto do Pentagon, meu app pessoal de organização (PWA). O visual implementado na rodada anterior (manchas coloridas desfocadas no fundo, vidro em todos os cartões, rótulos coloridos em caixa alta, ícones em quadradinhos coloridos, fonte Inter) ficou genérico e não vai continuar. Quero trocar tudo por uma direção nova chamada **Pentagon Glass**, fiel ao vidro dos apps da Apple: profissional, limpa, com vidro espelhado só na camada de navegação.

Este documento substitui toda a parte visual do prompt anterior (sistema de design, navegação, restyle das telas, visual da Meta e do assistente). **A lógica não muda**: regras da Meta, dados, seeds, lembretes, ferramentas do assistente e tudo que já funciona continuam iguais. Se perceber que alguma parte da lógica da Meta pedida antes ainda não existe, liste no plano e me pergunte antes de implementar.

## 0. Como trabalhar

1. Leia o projeto inteiro antes de codar e siga os padrões existentes: pastas, componentes, rotas, camada de dados, sistema de tema e configurações. Não crie padrão novo se já existir um equivalente. Não adicione dependências sem justificar.
2. Me mostre um plano curto (arquivos que vai criar, mudar e remover) e só depois implemente.
3. Branch feat/pentagon_glass, commits pequenos por etapa, sem push.
4. Ordem: tokens e classes de vidro, remoção do visual antigo, navegação (barra de abas, topo, barra lateral), componentes base (célula, lista, cabeçalho de seção, botões, switch, controle segmentado, sheet), Home com o pentágono, Meta (4 abas), demais telas, assistente, testes.
5. Tudo nos planos gratuitos. Textos de interface em português do Brasil, sem travessão nem hífen como pontuação.

## 1. Referências

A pasta referencia_design (na raiz do projeto) agora tem duas subpastas. A nova manda no visual. A antiga só serve para conferir a estrutura e o conteúdo das telas que ainda não foram redesenhadas.

- glass (fonte da verdade do visual):
  - GlassMaterial.dc.html: receita do vidro, regras de uso, tipografia, números e cores.
  - GlassHome.dc.html: Home no iPhone, claro e escuro lado a lado.
  - GlassMeta.dc.html: Meta, aba Hoje, claro e escuro lado a lado.
- templates_v1 (só estrutura e conteúdo): Meta Treino, Dieta e Progresso, Agenda, Provas, Estudos, Estágio, Lembretes, Ajustes e Assistente. Pegue daqui o que cada tela mostra. A aparência dessas telas vem da seção 6 deste documento.

Os arquivos .dc.html usam uma sintaxe de template própria (campos entre chaves duplas, repetições, condicionais). Leia como HTML com estilos e CSS no topo. Valores entre colchetes são dados dinâmicos. Textos de exemplo são ilustração: use os dados reais do app.

## 2. Remover o visual antigo

- Apague as manchas desfocadas e animadas do fundo, a animação de deriva e os fundos com cor por área.
- Apague o vidro dos cartões de conteúdo. Cartão de conteúdo vira célula sólida (seção 4).
- Apague sombras coloridas, rótulos coloridos em caixa alta, quadradinhos coloridos atrás de ícones (exceto em Ajustes, seção 6) e cores de fundo pastel em caixas de aviso.
- Remova a opção "Movimento do fundo" de Ajustes.
- Pare de carregar a Inter como fonte principal (seção 3).

## 3. Tokens

Use o mecanismo de tema que o app já tem (atributo, classe ou outro). Os nomes abaixo são sugestão; ajuste ao padrão do projeto.

```css
:root,
[data-theme="light"] {
  --bg: #f2f2f7;
  --cell: #ffffff;
  --label: #000000;
  --label-2: #6c6c70; /* texto secundário, passa 4,5:1 */
  --label-3: #c7c7cc; /* só para chevrons e anéis vazios, nunca texto */
  --sep: rgba(60, 60, 67, 0.16);
  --fill: rgba(120, 120, 128, 0.14); /* trilhas de barra, campos */
  --switch-off: #e9e9eb;
  --sel: rgba(120, 120, 128, 0.16); /* pílula da aba ativa */
  --thumb: #ffffff; /* seletor do controle segmentado */
  --hero: #0b0b0f; /* cartão do pentágono */
  --tint: #007aff; /* destaque do app, trocável em Ajustes */

  --glass: rgba(255, 255, 255, 0.52);
  --glass-rim: linear-gradient(
    160deg,
    #fff,
    rgba(255, 255, 255, 0.3) 35%,
    rgba(255, 255, 255, 0.1) 60%,
    rgba(255, 255, 255, 0.75)
  );
  --glass-sheen: linear-gradient(180deg, rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0) 52%);
  --glass-shadow:
    0 0 0 0.5px rgba(0, 0, 0, 0.07), 0 1px 2px rgba(0, 0, 0, 0.06), 0 8px 24px rgba(0, 0, 0, 0.1);

  /* áreas: cor de sinal (pontos, barras, anéis) e cor de texto */
  --aulas: #007aff;
  --aulas-txt: #0040dd;
  --provas: #ff3b30;
  --provas-txt: #d70015;
  --estudos: #af52de;
  --estudos-txt: #8944ab;
  --estagio: #30b0c7;
  --estagio-txt: #008299;
  --meta: #34c759;
  --meta-txt: #248a3d;
  --lembretes: #ff9500;
  --lembretes-txt: #c93400;
  --agua: #32ade6;
}

[data-theme="dark"] {
  --bg: #000000;
  --cell: #1c1c1e;
  --label: #ffffff;
  --label-2: #98989f;
  --label-3: #545458;
  --sep: rgba(84, 84, 88, 0.55);
  --fill: rgba(120, 120, 128, 0.32);
  --switch-off: #39393d;
  --sel: rgba(255, 255, 255, 0.12);
  --thumb: #636366;
  --hero: #141416;
  --tint: #0a84ff;

  --glass: rgba(44, 44, 48, 0.5);
  --glass-rim: linear-gradient(
    160deg,
    rgba(255, 255, 255, 0.6),
    rgba(255, 255, 255, 0.1) 35%,
    rgba(255, 255, 255, 0.03) 60%,
    rgba(255, 255, 255, 0.28)
  );
  --glass-sheen: linear-gradient(180deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0) 48%);
  --glass-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.5), 0 10px 30px rgba(0, 0, 0, 0.55);

  --aulas: #0a84ff;
  --aulas-txt: #0a84ff;
  --provas: #ff453a;
  --provas-txt: #ff453a;
  --estudos: #bf5af2;
  --estudos-txt: #bf5af2;
  --estagio: #40c8e0;
  --estagio-txt: #40c8e0;
  --meta: #30d158;
  --meta-txt: #30d158;
  --lembretes: #ff9f0a;
  --lembretes-txt: #ff9f0a;
  --agua: #64d2ff;
}
```

- Tema Automático segue o sistema. A escolha (Claro, Escuro, Automático) continua em Ajustes.
- Cor de destaque em Ajustes: Azul (padrão), Verde, Laranja e Grafite (Grafite usa --label como destaque). Ela muda só --tint.
- Atualize a meta theme-color para --bg de cada tema, para a barra do iPhone combinar.

### Tipografia

```css
--font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif;
--font-num: ui-rounded, "SF Pro Rounded", -apple-system, system-ui, sans-serif;
```

No iPhone, iPad e Mac isso renderiza a SF Pro, a fonte do sistema. A Inter fica só como reserva para Windows e Android, com font-display swap. Números de métrica, timer e contagem usam --font-num com algarismos tabulares.

| Estilo            | Tamanho | Peso            | Uso                                 |
| ----------------- | ------- | --------------- | ----------------------------------- |
| Large title       | 34      | 700             | título da tela                      |
| Sobretítulo       | 15      | 600, --label-2  | data acima do título                |
| Title 2           | 22      | 700             | cabeçalho de seção                  |
| Headline          | 17      | 600             | destaque em linha                   |
| Body              | 17      | 400             | texto de linha                      |
| Subheadline       | 15      | 400 ou 600      | rótulos de métrica                  |
| Footnote          | 13      | 400, --label-2  | subtítulo de linha, rodapé de seção |
| Tab               | 10      | 600             | rótulo da barra de abas             |
| Número herói      | 46      | 700, --font-num | porcentagem do pentágono            |
| Número de métrica | 38      | 700, --font-num | calorias, proteína                  |
| Número de linha   | 30      | 700, --font-num | água, contagens                     |

Espaçamento entre letras: 0,01 em negativo no geral, 0,025 em negativo no Large title. Nada de caixa alta com espaçamento largo.

### Ícones

Use a biblioteca de ícones que o app já tem, com traço de 1,8 a 2 px e pontas arredondadas, parecido com os mockups. Não use SF Symbols: a licença da Apple não permite em web. Ícone de aba selecionada fica preenchido ou com traço mais grosso. O ícone da aba Hoje é um pentágono.

## 4. Componentes

### Vidro (só para a camada de navegação)

```css
.glass {
  position: relative;
  isolation: isolate;
  background: var(--glass);
  -webkit-backdrop-filter: blur(14px) saturate(190%);
  backdrop-filter: blur(14px) saturate(190%);
  box-shadow: var(--glass-shadow);
}
.glass::before {
  /* borda de luz: é o que dá o ar espelhado */
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: var(--glass-rim);
  -webkit-mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
}
.glass::after {
  /* reflexo do topo */
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--glass-sheen);
  z-index: -1;
  pointer-events: none;
}
.glass--on-dark {
  /* vidro sobre o cartão escuro do pentágono */
  --glass: rgba(255, 255, 255, 0.1);
  --glass-rim: linear-gradient(
    160deg,
    rgba(255, 255, 255, 0.7),
    rgba(255, 255, 255, 0.08) 40%,
    rgba(255, 255, 255, 0.3)
  );
  --glass-sheen: linear-gradient(180deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0) 50%);
  --glass-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
}
.glass-tinted {
  /* botão principal: vidro colorido */
  position: relative;
  isolation: isolate;
  background: var(--tint);
  color: #fff;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.45),
    inset 0 -1px 0 rgba(255, 255, 255, 0.18),
    0 0 0 0.5px rgba(0, 0, 0, 0.1),
    0 6px 16px rgba(0, 0, 0, 0.14);
}
.glass-tinted::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.32), rgba(255, 255, 255, 0) 55%);
  z-index: -1;
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass {
    background: color-mix(in srgb, var(--cell) 92%, transparent);
  }
}
@media (prefers-reduced-transparency: reduce) {
  .glass {
    background: var(--cell);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
```

Regras de uso:

- **Vidro só em:** barra de abas, botão do assistente, grupo de botões do topo, controle segmentado, barra lateral do notebook, acessório do timer, sheets e menus.
- **Nunca vidro sobre vidro.** Nunca sombra colorida. Nunca vidro em cartão de conteúdo.
- O vidro aparece de verdade quando o conteúdo passa por baixo. Garanta que as listas rolem por baixo da barra de abas e do topo.
- A distorção de lente do iOS 26 não existe no Safari para PWA. Não tente imitar com filtro SVG no iPhone. Se quiser, aplique como extra só onde backdrop-filter aceitar url() (Chrome no notebook), sem afetar o resto.

### Células e listas (conteúdo)

- Célula: fundo --cell, raio 24, sem sombra e sem borda. Margem lateral da tela 16 px.
- Lista agrupada: várias linhas dentro de uma célula, separador de 0,5 px em --sep, recuado até o início do texto (não vai de borda a borda).
- Linha de uma linha de texto: 52 px de altura. Linha com título e subtítulo: 64 a 66 px. Padding lateral 16.
- Chevron de navegação em --label-3, 14 px.
- Cabeçalho de seção: Title 2 (22, 700), com ação opcional à direita em --tint 17 regular (por exemplo "Agenda"). Espaço de 10 px acima.
- Rodapé de seção (explicações, regras, avisos): Footnote 13 em --label-2, fora da célula, com 16 px de recuo. É o lugar das regras de progressão, do aviso de push e das regras de ajuste de calorias.

### Topo da tela

- Grupo de botões em uma cápsula de vidro, alinhado à direita, com botões de 44 px.
- Abaixo: sobretítulo (data) e Large title.
- Ao rolar: quando o Large title sai da tela, aparece um título compacto centralizado (17, 600) e uma faixa de desfoque no topo, com máscara em gradiente que some para baixo (efeito de borda de rolagem do iOS). Use backdrop-filter blur(10px) e mask-image linear-gradient(#000 55%, transparent). Respeite env(safe-area-inset-top).

### Barra de abas (celular e iPad em pé, abaixo de 900 px)

- Cápsula de vidro flutuante com 64 px de altura, 16 px das laterais, e a distância do rodapé é o maior valor entre 24 px e env(safe-area-inset-bottom).
- Quatro abas: Hoje (pentágono), Agenda, Meta, Estudos. Ícone 24 em cima e rótulo 10/600 embaixo.
- Aba ativa: pílula --sel atrás, ícone e rótulo em --tint. A pílula desliza entre as abas com mola ao trocar.
- À direita, separado: botão circular de vidro de 64 px com o microfone em --tint, que abre o assistente.
- As outras áreas (Provas, Estágio, Lembretes, Ajustes) ficam acessíveis do jeito que o app já faz hoje. Se não houver, use o grupo de botões do topo da Home com um menu em sheet.
- Reserve espaço no fim de toda tela rolável para a barra não cobrir o último item.

### Barra lateral (900 px ou mais)

- Painel de vidro flutuante: 12 px de margem da janela, 260 px de largura, raio 28, altura total.
- Logo (pentágono e "Pentagon") no topo, itens de 44 px com raio 12: Hoje, Agenda, Meta, Provas, Estudos, Estágio, Lembretes, Ajustes. Item ativo com fundo --sel e texto em --tint.
- No fim do painel, botão "Falar com o assistente" em glass-tinted.
- Conteúdo à direita sobre --bg, com largura máxima de 1200 px e grade de células com colunas de no mínimo 320 px. A barra de abas não aparece.

### Botões

- Principal: glass-tinted, cápsula, 44 a 50 px de altura, texto 16 a 17 com peso 600.
- Secundário: cápsula com fundo --fill e texto --label.
- De texto: só --tint, sem fundo (como "Agenda" no cabeçalho de seção).
- Ícone flutuante: círculo de vidro de 44 px.
- Toque: escala 0,93 a 0,95 e volta com mola, cubic-bezier(.3,1.5,.5,1) em 0,35 s.

### Controles

- Switch no padrão iOS: 51 × 31, ligado com fundo --meta (verde do sistema), desligado com --switch-off, bolinha branca de 27 px com sombra. Use input checkbox real com role switch.
- Check de lista (refeições, séries, trilha, tarefas): círculo de 26 px. Vazio tem traço de 1,5 px em --label-3. Marcado fica preenchido com a cor da área e check branco.
- Controle segmentado: cápsula de vidro de 44 px, seletor --thumb com sombra suave que desliza com mola.
- Campos: fundo --fill, raio 12, altura 44, texto 17. Em linhas de formulário (como "Peso de hoje") o campo fica sem fundo, alinhado à direita em --label-2.
- Barras de progresso: 6 px, trilha --fill, preenchimento na cor da área, largura animada em 0,5 s.

### Sheets

- Sobem do rodapé (420 ms, cubic-bezier(.2,.9,.2,1)), flutuando com 8 px de margem lateral e do rodapé, raio 34, alça de 36 × 5 no topo.
- Material: vidro mais espesso (fundo da célula com 72% de opacidade e desfoque de 30 px), com a mesma borda de luz. Dentro, linhas sem fundo, só com separadores.
- Fundo da tela escurece com preto a 20% atrás do sheet.

### Movimento e acessibilidade

- Entrada de tela: fade com deslize de 16 px. Números e barras animam a mudança.
- Com redução de movimento: sem escala, sem deslize, sem mola, só fade.
- Com redução de transparência: vidro vira sólido (classe .glass já cobre).
- Contraste mínimo de 4,5 para 1 em texto e 3 para 1 em texto grande. Texto colorido sobre fundo claro sempre usa a variável *-txt.
- Elementos interativos reais (button, a, input com label), alvos de no mínimo 44 px, rótulo acessível em botões só com ícone, SVG decorativo escondido de leitores de tela.

## 5. Home e o pentágono do dia

Siga GlassHome.dc.html.

- Topo: grupo de vidro com Lembretes e Novo, data por extenso ("Quarta, 2 de dezembro") e Large title "Hoje".
- **Cartão do pentágono** (assinatura do Pentagon): fundo --hero em claro e escuro, com uma luz branca a 7% no centro em gradiente radial e raio 30. Texto branco. Em cima, "Seu dia" (15/600, #A1A1A6) e a porcentagem em número herói. À direita, botão circular glass--on-dark que abre os detalhes. Embaixo, uma linha de resumo em 13 #A1A1A6 (por exemplo "Estágio concluído" à esquerda e "2 de 5 refeições" à direita).
- Geometria do gráfico em SVG próprio, sem biblioteca: viewBox "-40 10 380 260", centro (150, 145), raio 100. Os cinco eixos começam no topo e seguem em sentido horário, separados por 72°: Aulas, Estágio, Meta, Estudos, Provas. Ponto de cada eixo: x = 150 + 100 · v · sen(θ) e y = 145 − 100 · v · cos(θ), com v entre 0 e 1. Três pentágonos de grade (v = 1/3, 2/3 e 1) em branco com 16%, 10% e 8%, mais linhas dos eixos com 7%. A forma do dia tem preenchimento branco a 13% e traço branco de 2 px com cantos arredondados. Cada vértice tem um ponto de raio 5,5 na cor da área (variante escura) com contorno da cor do cartão. Rótulos com 13/600 em #A1A1A6, fora da grade.
- Ao abrir, a forma cresce do centro (escala 0,6 até 1, com fade) em 0,6 s com mola. Sem animação com redução de movimento. O SVG tem um aria-label descrevendo cada área e seu valor.
- **Cálculo de cada eixo (v entre 0 e 1), usando os dados que o app já tem:**
  - Aulas: 0 antes da aula do dia, proporção do tempo durante a aula, 1 depois que ela termina. Sem aula no dia, o eixo fica inativo.
  - Estágio: horas registradas no dia divididas pelas horas previstas. Se o app não registra horas, use o horário (7h30 às 12h00), com a mesma lógica da aula. Sábado e domingo ficam inativos.
  - Meta: média entre refeições marcadas sobre 5, água sobre a meta (máximo 1), creatina (0 ou 1) e, só em dia de treino, treino concluído (0 ou 1).
  - Estudos: minutos estudados hoje divididos pela meta diária de estudo, que fica em configurações com padrão de 120 min.
  - Provas: tarefas de revisão do dia concluídas sobre planejadas. Se o módulo de Provas não tiver esse conceito, ou não houver prova nos próximos 14 dias, o eixo fica inativo. Me avise do que usou.
  - Eixo inativo: ponto vazado cinza, rótulo com 50% de opacidade, valor 0 no desenho e fora da média.
  - Porcentagem do dia = média dos eixos ativos, arredondada.
  - Escreva isso como função pura, com testes.
- Tocar no cartão abre um sheet "Seu dia" com uma linha por área: ponto colorido, nome, o que contou (por exemplo "2 de 5 refeições, [água] de [meta] L") e a porcentagem.
- **A seguir:** cabeçalho com "Agenda" à direita e uma lista agrupada de eventos do resto do dia (aulas, estudo, estágio, refeições, treino). Cada linha tem o horário em --font-num 15/600 numa coluna de 52 px, o título e um subtítulo com área e detalhe, e um ponto de 9 px na cor da área à direita. O evento em andamento mostra "Agora" no lugar do horário, na cor de texto da área.
- No notebook, o pentágono fica numa coluna maior à esquerda, com "A seguir" ao lado, e logo abaixo células menores de resumo (Meta: kcal do dia; Provas: dias para a próxima; Estudos: minutos de hoje).

## 6. Telas

Todas usam a mesma estrutura: topo com grupo de vidro, sobretítulo e Large title, conteúdo em células sobre --bg, regras e avisos em rodapé de seção.

### Meta, aba Hoje (GlassMeta.dc.html)

- Sobretítulo "Quarta · Semana 1 · [peso atual] kg" (dia, semana, peso atual). Título "Meta". Topo com Histórico e o menu de mais opções.
- Controle segmentado de vidro: Hoje, Treino, Dieta, Progresso.
- Célula de energia em duas colunas: Calorias (número de métrica em --meta-txt, "de [meta] kcal", barra verde) e Proteína (número em --lembretes-txt, "de [meta] g", barra laranja). Separador e, embaixo, "Carboidrato X de [meta] g" e "Gordura Y de [meta] g" em Footnote.
- Refeições: cabeçalho com "N de 5" à direita em --label-2. Lista agrupada, uma linha por refeição, com check à esquerda, nome e subtítulo "[hora] · [kcal] kcal · P [g]". A linha inteira é o botão.
- Treino: uma célula com link. Em dia de treino, ícone de halteres em --meta, "B · Inferior 1" e "16h30 · 6 exercícios". Em descanso, ícone de lua em --label-2, "Descanso hoje" e "Próximo: C · Superior 2, amanhã 16h30".
- Água e suplementos: uma célula com a água (rótulo, número de linha em --aulas-txt, "de [meta] L", botão glass-tinted "+ 250 ml" e barra --agua), depois os switches de Creatina 5 g e Whey pré treino, e por fim a linha "Peso de hoje" com o campo à direita.

### Meta, aba Treino

- Chips A, B, C, D num controle segmentado secundário (cápsula com --fill, sem vidro).
- Célula do exercício atual: "1 de 6", nome em Title 2, "4 × 6 a 10 · descanso 2 min" em Footnote e botão de histórico (ícone em --tint, sem fundo).
- Sugestão de progressão: linha dentro da mesma célula com ícone de seta em --meta e o texto em --label. Sem caixa colorida.
- Séries numa lista agrupada: número, "Última vez" em --label-2, campos Kg e Reps (fundo --fill, 44 px) e check circular de 44 px.
- Próximos exercícios: lista agrupada com nome, séries × reps e última carga em --label-2, com chevron.
- Regras de progressão no rodapé da seção.
- **Timer de descanso como acessório da barra de abas:** uma cápsula de vidro de 52 px logo acima da barra de abas, com ícone, tempo em --font-num, rótulo e botão "Pular". Aparece ao marcar uma série e some quando o descanso acaba.
- "Concluir" fica no grupo de vidro do topo, como botão glass-tinted verde.
- Histórico do exercício em sheet.

### Meta, aba Dieta

- Célula "Total do plano" com quatro números em --font-num (kcal, proteína, carboidrato, gordura) e a meta embaixo de cada um em Footnote.
- Uma célula por refeição: nome e horário na primeira linha, "[kcal] kcal · P [g] · C [g] · G [g]" em Subheadline, itens em Body e, depois de um separador, a linha "Trocas" com ícone de troca em --label-2 e as substituições em Footnote.
- Linha de ajuste de calorias, quando existir, como célula com ícone em --lembretes.
- Aviso da tabela TACO no rodapé da seção.

### Meta, aba Progresso

- Três células pequenas lado a lado: Atual, Meta 1 e Meta 2, com o número em --font-num e o rótulo e a data em Footnote.
- Gráfico numa célula, no estilo do app Saúde: linha do peso em --tint com pontos, metas como linhas tracejadas em --label-3 com o rótulo "[meta 1] kg" e "[meta 2] kg" à direita em Footnote, trajetória planejada pontilhada em --label-3 e eixo X em meses em Footnote. Controle segmentado secundário "Semanas" e "Meses" acima. Tocar num ponto mostra um balão de vidro com a data e o peso.
- Registrar pesagem: linha de formulário com o campo e um botão glass-tinted "Salvar".
- Sugestão de ajuste pendente: célula com ícone em --lembretes, texto e dois botões, "Aplicar" (glass-tinted) e "Dispensar" (de texto).
- Regras de ajuste no rodapé da seção.
- Medidas: lista agrupada com o último valor e a diferença em Footnote.

### Agenda

- Faixa da semana estilo app Calendário: letras dos dias em Footnote e número do dia em 17. O dia selecionado fica num círculo preenchido de --tint com número branco, e hoje fica em --tint sem círculo quando não está selecionado.
- Eventos do dia em lista agrupada, como em "A seguir" na Home: horário e fim em --font-num, título, local e ponto da área. O evento em andamento mostra "Agora".
- Aulas da semana em lista agrupada, com o dia em --label-2 e a matéria em Body.
- Botão Novo no grupo de vidro do topo.

### Provas

- Célula de destaque: número de dias em --font-num 64/700 em --provas-txt, "dias para Cálculo", data e conteúdo em Footnote, barra de revisão --provas e botão secundário "Plano de revisão".
- Próximas provas em lista agrupada: bloco de data com o dia da semana em 11/600 --provas-txt e o número em 20/700, matéria e detalhe.
- Controle segmentado secundário: Próximas, Feitas, Notas.

### Estudos

- Célula do timer: anel único de 180 px com traço de 10 em --estudos sobre trilha --fill, tempo em --font-num 42, tópico atual em Headline, botão glass-tinted roxo "Começar" ou "Pausar" e botão secundário "Zerar". Só se o app já tiver o timer; se não tiver, me avise e aplique só o visual do que existe.
- Semana: sete barras verticais de 6 px de largura em --estudos (altura proporcional aos minutos), com as letras dos dias embaixo.
- Trilha: lista agrupada com checks circulares em --estudos.

### Estágio

- Célula com dois números lado a lado em --font-num: horas de hoje e da semana, com a meta em Footnote.
- "Em andamento": célula com título, descrição e etiquetas em cápsulas --fill de 13/600.
- Tarefas: lista agrupada com checks em --estagio. Concluídas ficam com texto em --label-2 e riscadas.
- Anotação do dia: campo de texto multilinha com fundo --fill e raio 16.

### Lembretes

- Lista agrupada por período (Manhã, Tarde, Noite), com o horário em --font-num, título, repetição em Footnote e um switch por lembrete. Inclui os lembretes da Meta.
- Aviso de push no iPhone no rodapé da seção: "No iPhone, as notificações só chegam com o Pentagon na Tela de Início (iOS 16.4 ou superior)."

### Ajustes

- Estilo do app Ajustes do iOS. Aqui é a única tela com quadradinhos coloridos atrás dos ícones, porque é o padrão nativo: 29 px, raio 7, ícone branco.
- Célula de perfil (avatar de 60 px com as iniciais em fundo --fill e texto --label, nome e descrição), depois Aparência (controle segmentado Claro, Escuro, Automático e as quatro bolinhas de cor de destaque), Notificações (switches), Assistente (atalho na tela bloqueada e mostrar o que foi feito) e Meta de estudo diária (minutos).

### Assistente de voz

- Sheet flutuante como na seção 4. Rótulo "Assistente Pentagon" em Footnote 600, botão fechar circular com --fill e a fala transcrita em 22/600.
- "O que eu fiz": lista sem fundo dentro do sheet, uma linha por ação, com ícone em círculo de 30 px na cor da área e o texto com o valor em negrito.
- Botões "Desfazer" (secundário) e "Ver na Meta" (glass-tinted).
- Embaixo: barras de onda finas em --tint enquanto escuta, microfone em círculo glass-tinted de 64 px e "Só ações dentro do Pentagon" em Footnote.
- Não mude a lógica do assistente nem as ferramentas.

## 7. Desempenho

- O desfoque fica só nos elementos de navegação. São no máximo 4 ou 5 por tela, o que roda bem no iPhone.
- Não aplique backdrop-filter em elementos que rolam junto com listas longas.
- Use transform e opacity nas animações. Tudo deve rodar a 60 fps num iPhone médio.

## 8. Entrega

1. Rode build, verificação de tipos e lint, e corrija tudo.
2. Testes de unidade para o cálculo do pentágono (eixos ativos e inativos, média, limites de 0 e 1) e para a lógica de tema e cor de destaque.
3. Teste em 390, 820, 1024 e 1440 px, no claro e no escuro, com redução de movimento e de transparência ligadas e desligadas. Confira num iPhone de verdade (Safari e app instalado na Tela de Início) se o vidro desfoca e se a barra de abas respeita a área segura.
4. Compare Home e Meta Hoje com os mockups da pasta glass, lado a lado, e liste qualquer diferença.
5. Me mande prints de Home, Meta Hoje, Treino com o timer ativo, Progresso, Agenda e o assistente aberto, nos dois temas.
6. Resumo final: o que mudou, o que foi removido, como cada eixo do pentágono foi calculado e o que ficou pendente.
