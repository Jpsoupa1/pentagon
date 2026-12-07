# Spec: fechar o Pentagon Glass e os achados baixos

Plano: Cerebro, "Fechar o Pentagon Glass e os achados baixos" (2026-12-07). Base `main` (produção). Merge autorizado pelo dono depois de CI e preview verdes.

## Objetivo

Todas as telas no Pentagon Glass sem o `Cartao` antigo, grupo de vidro no topo onde há ação, e os achados baixos da auditoria do Docker e da verificação visual resolvidos.

## Regras de interface

- Conteúdo em célula sólida `--cell` (`Lista`, `Celula`, `ListaAgrupada`, `CabecalhoSecao`); vidro só no topo, segmentado, sheets e menus; nada de vidro sobre vidro.
- Topo: `CabecalhoPagina` com `botoes` (vira `GrupoBotoes`); botões `Botao`/`BotaoLink` `variante="iconePlano"` de 44 px com `aria-label`. Modelos: `src/components/telas/hoje/BotoesDoTopo.tsx`, `src/components/telas/agenda/BotaoNovo.tsx`.
- Contraste: texto 4,5:1, ícone 3:1, nos dois temas; variantes `*-txt`.
- Mesmas ações e mesmos fluxos de antes; só muda a apresentação.

## Tarefas

| Onda | Tarefa | O quê                                                                                  |
| ---- | ------ | -------------------------------------------------------------------------------------- |
| 1    | T-032  | Segurança: login sem closure, papel sem superusuário na stack, imagens base por digest |
| 1    | T-033  | Grupo de vidro no topo: Provas, Estudos (com restos de Cartao), Estágio, Lembretes     |
| 1    | T-034  | Cartao fora de Áreas, Aulas e Trilhas                                                  |
| 2    | T-035  | Cartao fora de Cards e Meta; apagar `ui/Cartao.tsx`                                    |
| 2    | T-036  | Baixos visuais da barra lateral e chevrons                                             |

## Suposições

- Ajustes não tem ação de topo: fica sem grupo (não criar grupo vazio).
- Sem Dependabot (abriria PRs para a main sem o dono).
- Ação com texto longo que não cabe num ícone continua em `acoes`, com justificativa no relatório.
