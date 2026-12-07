# Spec: Pentagon Glass no Plano e achados médios

Plano: Cerebro, `02 Projetos/Pentagon/Planos/Aplicar o Pentagon Glass no Plano.md` (aprovado pelo dono em 2026-12-07). Ciclo anterior: `docs/specs/glass-outras-telas.md` (padrões do Glass valem aqui).

## Objetivo

O dono abre os estudos e vê o Plano no mesmo visual das outras telas: células sólidas, listas agrupadas, vidro só no topo e nas sheets. Junto, os pontos médios que a verificação visual achou ficam resolvidos: alvos de toque de 44 px, rótulos inteiros em 390 px e o assistente com o ícone de cada ação.

## Escopo (literal do plano)

### Entra

- **Frente A, Plano:** `src/app/(app)/plano/page.tsx`, `plano/inicio/page.tsx` (primeira abertura), `plano/arquivadas/page.tsx` e `src/components/telas/plano/*` (exceto `PlanoNoHoje`, que já migrou), trocando `Cartao` por `Celula`, `ListaAgrupada`, `Linha`, `CabecalhoSecao` e `RodapeSecao`. `e2e/glass.spec.ts` passa a varrer `/plano`, `/plano/inicio` e `/plano/arquivadas`, e os testes de Estudos com a conta fora do plano.
- **Frente B, achados médios e baixos:** Assistente ("O que eu fiz" com ícone em círculo de 30 px na cor da área, "Desfazer" com 44 px, sem "Ver na agenda" quando o pedido foi recusado); Ajustes (Blocos de estudo sem rótulo cortado e sem checkbox nativo em 390, "Cor de destaque" em uma linha, seletor de arquivo do Plano da Meta no padrão do app e em português, `chipOpcao` sem `--line-strong`); Estudos (pílula de duração em uma linha); Hoje (links do cabeçalho e de refeição com 44 px); Lembretes ("1 aberto"); Agenda (faixa dos dias com largura máxima em 1440).

### Não entra

- Grupo de vidro no topo de Provas, Estudos, Estágio, Lembretes e Ajustes.
- `Cartao` nas telas de Áreas, Aulas, Trilhas, Cards e Meta (o detector do `glass.spec` usa `/areas` como sanidade).
- Qualquer mudança de dado, regra, API ou do que o Plano grava.

## Padrões do Glass (do ciclo anterior)

- Conteúdo em célula sólida `--cell`, sem vidro. Vidro só no topo, controle segmentado principal, sheets e menus. Elemento rolável não leva `.glass`. Nada de `filter` em animação infinita.
- Tokens de `src/styles/tokens.css`; texto colorido sobre fundo claro usa `*-txt`; contraste de 4,5:1 para texto e 3:1 para ícone.
- Alvo de toque de pelo menos 44 px (`var(--touch)`).
- Não mudar `src/components/ui/*` nem `src/styles/*` sem necessidade; componente comum novo entra como arquivo novo, citado no relatório.
- Textos em português, sem travessão nem hífen como pontuação.

## Critérios de aceite (literais do plano)

1. Dado o dono no Plano, Primeira abertura e Arquivadas, quando a página carrega, então nenhum `Cartao` antigo aparece no conteúdo e o `glass.spec` passa nas três rotas.
2. Dado o Plano migrado, quando o dono conclui um conteúdo, troca um bloco ou anota um erro, então a ação e o texto são os mesmos de antes e os e2e de `plano.spec.ts` passam sem mudar o que provam.
3. Dado qualquer tela tocada em 390 px, quando o verificador mede, então todo alvo de toque tem pelo menos 44 px, nenhum rótulo é cortado e não há rolagem horizontal.
4. Dado o assistente com ações feitas, quando a resposta aparece, então cada ação tem o ícone em círculo na cor da área; quando o pedido é recusado, não aparece "Ver na agenda".
5. Caso negado: a conta fora do plano continua vendo `/estudos` (não o Plano), e o `glass.spec` de Estudos usa essa conta e confere a URL.
6. Caso vazio: Arquivadas sem trilha mostra o estado vazio no visual do Glass.

## Suposições (do plano, "O Claude decide")

1. "Desfazer" do assistente ganha 44 px de altura mantendo a largura; o ícone das ações vem de `tileDaAcao` (`src/components/voz/tile.ts`), estendido para todas as áreas.
2. O seletor de arquivo vira botão "Escolher arquivo" do app com o `input` escondido e o nome do arquivo ao lado.
3. Agenda em 1440 com largura máxima de leitura igual à das outras listas.
4. A primeira abertura (`/plano/inicio`) segue o mesmo padrão de células, sem tela nova.
5. (maestro) "1 aberto" no singular e plural correto para os outros números.

## Ondas

| Onda | Tarefa                                           | Telas                                |
| ---- | ------------------------------------------------ | ------------------------------------ |
| 1    | T-027 Plano principal                            | `/plano`                             |
| 1    | T-029 Assistente e alvos de Hoje                 | `/voz`, `/`                          |
| 1    | T-030 Ajustes                                    | `/ajustes`                           |
| 2    | T-028 Primeira abertura, Arquivadas e glass.spec | `/plano/inicio`, `/plano/arquivadas` |
| 2    | T-031 Estudos, Lembretes e Agenda                | `/estudos`, `/lembretes`, `/agenda`  |
