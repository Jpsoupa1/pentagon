# Spec: Pentagon Glass nas outras telas

Plano: Cerebro, "Aplicar o Pentagon Glass nas outras telas" (plano 2 do Pentagon Glass; o plano 1 é [implementar-pentagon-glass.md](implementar-pentagon-glass.md), PR #35). Texto literal do dono sobre cada tela: [implementar-pentagon-glass-pedido.md](implementar-pentagon-glass-pedido.md), seção 6 (Agenda, Provas, Estudos, Estágio, Lembretes, Ajustes, Assistente de voz), seção 3 (tokens) e seção 4 (componentes). Mockups, fora do git: `referencia_design/templates/` (`Agenda`, `Provas`, `Estudos`, `Estagio`, `Lembretes`, `Ajustes`, `Assistente` `.dc.html`, só estrutura e conteúdo) e `referencia_design/glass/GlassMaterial.dc.html` (material).

## Objetivo

Todas as telas do Pentagon passam a ter o mesmo visual da Home e da Meta: conteúdo em listas e células sólidas, vidro só na navegação, cor só como sinal. A Agenda fica fácil de usar no celular com a faixa da semana, e sobra do visual antigo sai do código e do banco.

## Decisões do dono (respostas da rodada de perguntas, literais)

- Assistente: fechar o PR #31 (Assistente do plano AI) antes e reestilizar o voz já com ele dentro.
- Agenda: faixa de dias e lista do dia, como o mockup; a grade semanal de colunas sai.
- Estágio: só o que existe, sem registrar horas.

## Regras de negócio (literais do plano)

- Nenhuma regra nova. Cada tela mostra os mesmos dados de hoje, filtrados pelo dono como hoje.
- Agenda: a faixa mostra segunda a domingo da semana atual, com setas ou deslize para outra semana; o dia escolhido vai na URL (`?dia=AAAA-MM-DD`) para voltar no mesmo lugar. Dia sem nada: estado vazio "Nada marcado para este dia".
- Estágio: célula "Em andamento" entre 7h30 e 12h00 em dia útil sem feriado de estágio, pela mesma regra do eixo Estágio do pentágono.
- Lembretes: agrupados em Manhã (até 11h59), Tarde (12h a 17h59) e Noite (18h em diante).
- Estudos: anel do timer só se o timer já existir na tela; não criar timer novo.

## Escopo

Entra: restyle de Agenda (`/agenda`), Provas (`/provas`), Estudos (`/estudos`), Estágio (`/estagio`), Lembretes (`/lembretes`), Ajustes completo (`/ajustes`) e assistente (`/voz`, `ModoVoz`); Agenda com faixa da semana e lista do dia no lugar do modo Semana com colunas; `movimento_fundo` fora do esquema; apagar `GraficoPentagono` e o que só ele usa; `theme-color` montado no servidor pela aparência do dono (`generateViewport`); contraste de Verde e Laranja sobre `--sel` no claro até 4,5:1; margem `-4px` de `Meta.module.css`; `e2e/glass.spec.ts` varrendo todas essas telas.

Não entra: mudar regras de negócio, consultas ou ações; mudar ferramentas ou lógica do assistente; registrar horas de estágio; navegação do PR #34 e Home e Meta (fora a margem); `npm audit`; o próprio PR #31.

## Telas (resumo; o texto que vale é a seção 6 do pedido)

- Estrutura comum: topo com grupo de vidro, sobretítulo e Large title (`CabecalhoPagina`), conteúdo em células sobre `--bg` (`Lista`, `Celula`), regras e avisos em rodapé de seção. Componentes de `src/components/ui/` do plano 1: `Lista`, `Celula`, `CabecalhoPagina`, `ControleSegmentado`, `FolhaInferior`, `Campo`, `Interruptor`, `CaixaSelecao`. Componente novo só se faltar e servir a duas telas ou mais.
- Agenda: faixa da semana estilo Calendário (letras em Footnote, número em 17; selecionado em círculo `--tint` com número branco; hoje em `--tint` sem círculo quando não selecionado), eventos do dia em lista agrupada como "A seguir" da Home (horário e fim em `--font-num`, título, local, ponto da área, "Agora" no evento em andamento), aulas da semana em lista agrupada (dia em `--label-2`, matéria em Body), botão Novo no grupo de vidro do topo.
- Provas: célula de destaque (dias em `--font-num` 64/700 `--provas-txt`, "dias para [matéria]", data e conteúdo em Footnote, barra de revisão `--provas`, botão secundário "Plano de revisão" se já houver destino), próximas provas em lista agrupada com bloco de data (dia da semana 11/600 `--provas-txt`, número 20/700), segmentado secundário Próximas, Feitas, Notas.
- Estudos: anel do timer só se já existir; semana em sete barras de 6 px em `--estudos` com letras embaixo; trilha em lista agrupada com checks circulares em `--estudos`.
- Estágio: célula "Em andamento" (título, descrição, etiquetas em cápsulas `--fill` 13/600); tarefas em lista agrupada com checks `--estagio`, concluídas em `--label-2` riscadas; anotação do dia em campo multilinha `--fill` raio 16 se já existir. Sem os números de horas.
- Lembretes: lista agrupada por Manhã, Tarde, Noite, horário em `--font-num`, título, repetição em Footnote, switch por lembrete, lembretes da Meta incluídos; rodapé "No iPhone, as notificações só chegam com o Pentagon na Tela de Início (iOS 16.4 ou superior)."
- Ajustes: estilo Ajustes do iOS, única tela com quadrados coloridos atrás dos ícones (29 px, raio 7, ícone branco); célula de perfil (avatar 60 px com iniciais em `--fill`, nome e descrição); Aparência (segmentado Claro, Escuro, Automático e as quatro bolinhas de destaque), Notificações (switches), Assistente, Meta de estudo diária (minutos).
- Assistente: sheet flutuante; "Assistente Pentagon" em Footnote 600, fechar circular `--fill`, fala em 22/600; "O que eu fiz" sem fundo, ícone em círculo de 30 px na cor da área, valor em negrito; "Desfazer" (secundário) e "Ver na Meta" (glass-tinted); ondas finas em `--tint`, microfone em círculo glass-tinted de 64 px, "Só ações dentro do Pentagon" em Footnote.
- Tamanhos: 390, 820, 1024 e 1440, claro e escuro. Textos sem travessão.

## Dados

- `settings.movimento_fundo` sai de `src/server/db/schema.ts` (veja Suposição 1 sobre o `DROP`).
- `generateViewport` lê a aparência do dono no servidor pelo mesmo caminho de `aparenciaDoUsuario()`; sem sessão, usa as duas cores por `media` de hoje.

## Critérios de aceite (literais do plano)

1. Dado qualquer uma das 7 telas, quando o e2e varre o DOM, então nenhum conteúdo tem `backdrop-filter`, classe `vidro-*` ou `Cartao` antigo (`e2e/glass.spec.ts` com todas as telas, `pendente: false`).
2. Dado a Agenda em 390 px, quando toco em quinta na faixa, então a lista mostra os itens de quinta, a URL ganha `?dia=` e recarregar mantém o dia; dia sem itens mostra "Nada marcado para este dia" (e2e).
3. Dado tema Escuro escolhido com o sistema no claro, quando a página carrega, então o `<meta name="theme-color">` do HTML do servidor já é a cor escura (e2e lendo o HTML inicial; unidade da função de viewport).
4. Dado a migration, quando roda num banco com dados, então `movimento_fundo` some e `settings` continua lendo e gravando (integração); `drizzle-kit check` limpo.
5. Dado destaque Verde ou Laranja no claro, quando medido sobre `--sel`, então o contraste é 4,5:1 ou mais (`tokens.test.ts` sem exceção).
6. Caso negado: outro usuário não vê nem muda nada do dono em nenhuma tela reestilizada (integração existente continua verde; nenhuma consulta nova sem filtro do dono).
7. Caso de erro: com o assistente sem resposta da API, a sheet mostra o erro de hoje no visual novo e Desfazer continua funcionando (e2e de `voz.spec.ts`).
8. Todos os e2e existentes passam com seletores por papel e nome; seletor de classe trocado só onde a classe deixou de existir, sem mudar o que o teste prova.

## Suposições

1. **`DROP` de `movimento_fundo` em dois deploys.** `obterAjustes` faz `select()` de todas as colunas de `settings`, e o código em produção (5d4f040) ainda declara `movimentoFundo` no esquema. Como as migrations rodam no build da Vercel antes do código novo, um `DROP COLUMN` no mesmo deploy quebra a leitura de `settings` em produção durante o build (e de vez, se o build falhar depois da migration), contra a regra 4 de `.claude/rules/zona-sensivel.md`. Então: neste PR a coluna sai do esquema e a migration gerada fica sem efeito no banco (comentário explicando, snapshot já sem a coluna, para o CI de esquema em dia passar); o `DROP COLUMN IF EXISTS` com `lock_timeout` vai num segundo PR pequeno (`drizzle-kit generate --custom`), aberto só depois do primeiro estar em produção e com o sim do dono. O critério 4 fecha no segundo PR.
2. Agenda: `?semana=` antigo continua aceito e cai no mesmo dia da semana de hoje (ou segunda, se hoje não estiver nela); `?dia=` inválido cai em hoje. O filtro por área que existe hoje continua, como controle secundário.
3. Agenda: "aulas da semana" lista as ocorrências de aula da semana exibida, a partir dos mesmos dados já carregados; nenhuma consulta nova.
4. Provas: "Plano de revisão" só aparece se já houver destino para ele hoje; não se cria tela nova. Barra de revisão usa o checklist da prova, como o eixo Provas.
5. Estudos: "Semana" usa os minutos de sessões e blocos já carregados na tela; sem dado, as barras ficam em zero. Se a tela já tem timer, aplica o anel; se não, só o visual do que existe (registrar no relatório).
6. Lembretes: o grupo de cada lembrete sai do horário dele no fuso do dono (`settings.fuso`).
7. `theme-color`: com o tema Automático, continua com as duas cores por `media`; com Claro ou Escuro, uma cor só, a do tema escolhido.
8. Ajustes: o atalho na tela bloqueada e "mostrar o que foi feito" só entram se já existirem como ajuste hoje; não se cria ajuste novo.

## Ondas

| Onda | Tarefa | Resumo                                                                                                                                         | Depende     |
| ---- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 1    | T-020  | Agenda: faixa da semana, lista do dia por `?dia=`, aulas da semana, sem grade semanal                                                          | nada        |
| 1    | T-021  | Provas e Lembretes (`Acoes.tsx` é comum às duas)                                                                                               | nada        |
| 1    | T-022  | Estudos e Estágio                                                                                                                              | nada        |
| 2    | T-023  | Ajustes completo                                                                                                                               | nada        |
| 2    | T-024  | Limpeza e qualidade: `movimento_fundo` fora do esquema, `GraficoPentagono`, `theme-color` no servidor, contraste, margem da Meta, `glass.spec` | T-020 a 022 |
| 3    | T-025  | Assistente e voz (só com o PR #31 na `main`)                                                                                                   | T-024       |
