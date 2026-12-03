# Spec: Pentagon Glass na base, Home e Meta

Plano: Cerebro, "Implementar o Pentagon Glass na base, Home e Meta". Texto literal do dono: [implementar-pentagon-glass-pedido.md](implementar-pentagon-glass-pedido.md) (as seções citadas abaixo são desse arquivo). Mockups, fora do git: `referencia_design/glass/` (GlassMaterial, GlassHome, GlassMeta) e `referencia_design/templates/` (Meta_Treino, Meta_Dieta, Meta_Progresso).

## Objetivo

Trocar o visual do PR #33 pelo Pentagon Glass: conteúdo em células sólidas, vidro espelhado só na navegação, cor só como sinal. A Home ganha o pentágono do dia e a Meta ganha o visual dos mockups nas 4 abas. As outras telas só herdam tokens e componentes (o restyle delas é o plano 2).

## Decisões do dono

1. Esteira completa, plano dividido em dois. Este é o plano 1: base, Home e Meta.
2. Eixo Estudos: soma da duração planejada das sessões e blocos de estudo com `feita_em` hoje, dividida por `settings.meta_estudo_min` (padrão 120), máximo 1. Sem timer novo.
3. Eixo Provas: itens marcados de `checklist_items` sobre o total, da prova (`assessments`) mais próxima com data nos próximos 14 dias. Sem prova no prazo ou checklist vazio: inativo.
4. Navegação: vale o comportamento do PR #34 (barra de 64 px a `max(12px, calc(var(--safe-bottom) - 8px))` do rodapé, 5 abas com Mais, microfone separado, imersão, botão do Pentagon, doca, zoom travado). Muda só o material.
5. Destaque: Azul (padrão), Verde, Laranja e Grafite. Roxo sai; quem usa vira Azul na migration. Grafite usa `--label` como `--tint`.

## Regras do pentágono (função pura em `src/lib/pentagono-dia.ts`)

Entrada: dados do dia já carregados e o instante atual em `America/Sao_Paulo`. Saída: os 5 eixos na ordem Aulas, Estágio, Meta, Estudos, Provas, cada um `{ ativo, v (0 a 1), detalhe }`, e `porcentagem`.

- Aulas: sem aula no dia, inativo. Com aulas: tempo de aula já passado sobre o tempo total de aula do dia (0 antes, 1 depois).
- Estágio: 7h30 às 12h00, mesma lógica. Sábado, domingo e feriado com área estágio em `holidays`: inativo.
- Meta: média de (refeições marcadas ÷ 5), (água ÷ meta, máximo 1), creatina (0 ou 1) e, só em dia de treino, treino concluído (0 ou 1). Sem perfil da Meta: inativo.
- Estudos: decisão 2. Nada planejado e nada feito: inativo.
- Provas: decisão 3.
- Porcentagem: média dos ativos × 100, arredondada. Nenhum ativo: 0 e o texto "Sem nada previsto hoje".
- Eixo inativo: ponto vazado cinza, rótulo com 50% de opacidade, 0 no desenho, fora da média.
- Geometria: seção 5 do pedido (viewBox "-40 10 380 260", centro 150,145, raio 100, grade em 1/3, 2/3 e 1).

## Dados

Migration nova (`npm run db:generate`, nunca SQL à mão fora do gerado, salvo o `update` de dados):

- `settings.meta_estudo_min smallint not null default 120`, check entre 15 e 600.
- `cor_destaque`: `update settings set cor_destaque = 'azul' where cor_destaque = 'roxo'` antes do novo check com azul, verde, laranja, grafite. `coresDestaque` em `src/lib/dominio.ts`.
- `movimento_fundo` continua no banco, sem uso no código (sai no plano 2: as migrations rodam no build da Vercel antes do código novo).

Validação no servidor (`src/lib/validacao.ts`, `src/app/api/ajustes/route.ts`), filtrada pelo dono como hoje.

## Telas

- Base: seções 2, 3 e 4 do pedido. Vidro só em: barra de abas, botão do assistente, botão do Pentagon, doca, grupo do topo, controle segmentado, barra lateral, acessório do timer, sheets e menus.
- Home: seção 5 e `GlassHome.dc.html`. Notebook: pentágono em coluna maior à esquerda, "A seguir" ao lado, células de resumo abaixo (Meta kcal do dia, Provas dias para a próxima, Estudos minutos de hoje).
- Meta: seção 6 (Hoje, Treino, Dieta, Progresso) e `GlassMeta.dc.html`; estrutura das abas pelos templates.
- Ajustes: só destaque com Grafite, "Meta de estudo diária" em minutos e a saída de "Movimento do fundo".

## Critérios de aceite

1. Pentágono: média dos ativos arredondada, v sempre entre 0 e 1, inativo fora da média; limites 0 e 1, nenhum ativo, aula em andamento, fim de semana e feriado no estágio, Meta com e sem treino, Provas sem prova no prazo (unidade).
2. Home e Meta Hoje batem com os mockups em 390, 820, 1024 e 1440 px nos dois temas; diferenças listadas no relatório (verificador visual).
3. `backdrop-filter` só em elementos de navegação; nenhum `FundoVivo` nem `vidro-*` em cartão de conteúdo (e2e que varre o DOM em Home e Meta).
4. Ajustes: Grafite e 90 min salvam e mudam `--tint` e o eixo Estudos; 5, 900 ou cor fora do conjunto dão 400 sem mudar nada (integração).
5. Treino: marcar série mostra o timer como cápsula de vidro de 52 px acima da barra de abas, com "Pular", e some no fim do descanso (e2e).
6. Redução de movimento: sem escala, deslize nem mola, só fade. Redução de transparência: vidro sólido (e2e com emulação).
7. Os e2e de `e2e/navegacao.spec.ts` (PR #34) passam sem mudar o que testam.
8. Caso negado: outro usuário não lê nem muda o `settings` do dono (integração).

## Suposições

- Várias aulas no dia contam pelo tempo total de aula.
- O `GraficoPentagono` antigo (radar semanal) sai da Home; o componente fica se outra tela usar, até o plano 2.
- Telas fora deste plano não são reescritas: herdam tokens, `Cartao` como célula e os componentes base.
- A Inter continua carregada por `next/font` só como reserva no fim da pilha; a fonte principal é a do sistema.
- `data-movimento` deixa de existir no `<html>`; o seletor equivalente em `voz/ModoVoz.module.css` fica inerte até o plano 2.

## Ondas

| Onda | Tarefa | Resumo                                                                                                                    | Depende      |
| ---- | ------ | ------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 1    | T-010  | settings: migration, validação, API, Ajustes (destaque, meta de estudo, sem movimento)                                    | nada         |
| 1    | T-011  | fundadora visual: tokens, tipografia, vidro, tema e destaque no CSS, remoção do visual antigo, navegação no material novo | nada         |
| 2    | T-012  | componentes base e topo da tela                                                                                           | T-011        |
| 3    | T-013  | pentágono do dia e Home                                                                                                   | T-010, T-012 |
| 3    | T-014  | Meta Hoje e Dieta                                                                                                         | T-012        |
| 3    | T-015  | Meta Treino e Progresso, timer como acessório                                                                             | T-012        |
