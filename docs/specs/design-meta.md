# Spec: design Liquid Glass e página Meta

Plano: `~/Cerebro/02 Projetos/Pentagon/Planos/Criar a pagina Meta e o design Liquid Glass.md`.
Detalhe de cada seção do pedido (medidas, cores, regras): `docs/specs/design-meta-pedido.md`.
Mockups (fonte da verdade visual): `referencia_design/design_geral/*.dc.html` e `referencia_design/templates/*.dc.html`. Ler como HTML com estilo inline; `{{...}}`, repetições e condicionais são sintaxe de protótipo; `[N]`, `[DATA]` etc. são dados reais.
Antes de escrever código Next: `node_modules/next/dist/docs/` (Next 16.4.1, ver AGENTS.md).

## Objetivo

Visual de vidro fosco em todo o app, navegação nova (pílula flutuante abaixo de 900 px, barra lateral a partir de 900 px) e a página Meta (Hoje, Treino, Dieta, Progresso) para o projeto de ganho de massa, com lembretes e 5 ferramentas no assistente de voz.

## Fora de escopo

Tela de edição do plano e das fichas; timer de foco em Estudos (não existe hoje); bibliotecas novas (animação, ícones, gráfico, fontes fora do `next/font`); push, merge, deploy e banco remoto.

## Quem pode o quê

- Toda rota e serviço exige sessão (`rota()` em `src/server/api.ts`, `exigirUsuario()` em `src/server/sessao.ts`) e filtra por `user_id` do dono da sessão. Nunca aceitar `user_id` do cliente.
- A Meta é conteúdo pessoal: só aparece e só semeia para quem `recebeConteudoPessoal(email)` (`src/server/permissao.ts`). Para os outros: item de menu oculto (`soDono: true`) e `/meta*` responde `notFound()`; APIs `/api/meta/*` respondem 404.
- Acesso a registro de outro usuário (por `id`) responde 404 sem alterar nada.

## Modelo de dados (migration 0012, `npm run db:generate`)

Em `src/server/db/schema.ts`, seção "Meta", com `id uuid defaultRandom`, `userId: dono()`, `createdAt: criadoEm()` e chaves únicas que incluem `user_id`:

- `area_id` ganha o valor `meta` (cor #30D158; atualizar `AreaId`, `areaIds` e onde houver `switch` exaustivo).
- `settings` ganha: `tema` (`claro|escuro|auto`, padrão `auto`), `movimento_fundo` (bool, padrão true), `cor_destaque` (`azul|verde|roxo|laranja`, padrão `azul`), `notif_meta` (bool true), `notif_provas_3d` (bool true), `silencio_aula` (bool false), `assistente_atalho` (bool true), `assistente_mostrar_feito` (bool true), `meta_semeada_em` (timestamptz).
- `meta_perfil` (1 por usuário, PK `user_id`): `altura_cm`, `peso_inicial_kg numeric(5,2)`, `data_inicial date`, `meta1_kg`, `meta1_data`, `meta2_kg`, `ritmo2_min`, `ritmo2_max`, `kcal_dia`, `proteina_g`, `carbo_g`, `gordura_g`, `agua_ml`, `creatina_g`, `ajuste_kcal_aplicado int default 0`, `ajuste_carbo_aplicado int default 0`, `limiar_baixo 0.25`, `limiar_alto 0.6`, `kcal_somar 250`, `kcal_tirar 200`.
- `meta_refeicoes`: `chave` (`cafe_da_manha|almoco|pre_treino|lanche|jantar`, única por usuário), `ordem`, `nome`, `horario time`, `itens jsonb [{alimento, taco, quantidade, unidade, gramas}]`, `kcal`, `proteina_g`, `carbo_g`, `gordura_g` (numeric(6,1)), `substituicoes jsonb text[]`, `ativo`, `lembrete_ativo bool`, `lembrete_horario time`.
- `meta_refeicao_log`: `data`, `refeicao_id` FK, `feito`, `marcado_em`; único (`user_id`,`data`,`refeicao_id`).
- `meta_dia`: `data`, `agua_ml`, `agua_historico jsonb int[]` (para desfazer), `creatina`, `whey`, `peso_opcional_kg`; único (`user_id`,`data`).
- `meta_treinos`: `letra` (único por usuário), `nome`, `dia_semana smallint` (0 dom a 6 sáb), `horario_inicio`, `horario_fim`, `lembrete_ativo`.
- `meta_exercicios`: `treino_id` FK cascade, `ordem`, `nome`, `series`, `reps_min`, `reps_max`, `por_perna`, `descanso_s`, `incremento_kg numeric(4,2)`, `variantes text[]`, `apelidos text[]` (para a voz). Único (`treino_id`,`ordem`).
- `meta_sessoes`: `data`, `treino_id`, `iniciado_em`, `concluido_em` nullable. No máximo uma sessão aberta por (`user_id`,`treino_id`,`data`).
- `meta_series_log`: `sessao_id` FK cascade, `exercicio_id`, `numero`, `carga_kg numeric(6,2)`, `reps`, `concluida`, `variante`, `registrado_em`, `chave_idem text` (única por usuário, para a fila offline). Único (`sessao_id`,`exercicio_id`,`numero`).
- `meta_pesagens`: `data`, `peso_kg numeric(5,2)`, `oficial`, `origem` (`app|voz|hoje`). Uma oficial por semana (seg a dom) é regra de serviço, não índice.
- `meta_medidas`: `data`, `braco_cm`, `peito_cm`, `cintura_cm`, `coxa_cm` (nullable).
- `meta_ajustes`: `data`, `tipo` (`somar|tirar`), `kcal`, `carbo_g`, `status` (`pendente|aplicado|dispensado`), `decidido_em`, `pesagem_base_id`.
- Lembretes extras: `meta_perfil.lembrete_pesagem_ativo/horario` (terça 06:30) e `lembrete_creatina_ativo/horario` (12:30).

## Seed (`src/server/meta/seed.ts`, `npm run seed:meta`)

- Padrão de `src/server/rotina/seed.ts`: transação, `meta_semeada_em` em `settings`, insert com `onConflictDoNothing` nas chaves únicas. Rodar duas vezes não duplica nem apaga.
- Disparado no servidor pelo primeiro acesso a `/meta*` ou `/api/meta/*` de quem recebe conteúdo pessoal. Script local para todos os donos, no molde de `scripts/seed-rotina.ts`.
- O plano do dono não fica no repositório: ver o plano no Cerebro (Meta plano.json). Os valores de refeições, porções, metas diárias e fichas entram pela importação (`POST /api/meta/plano`, tela "Importar plano"); os testes e o e2e usam o plano fictício de `tests/plano-exemplo.ts`.
- Macros das refeições calculados por `src/server/meta/taco.ts` (valores da TACO 4ª ed.; leite e whey por rótulo médio, pasta de amendoim pelo amendoim torrado; cada alimento com a fonte). `meta_perfil` recebe as metas diárias do plano (decisão do dono).
- `descanso_s` 120 quando `reps_min <= 8`, senão 60; incremento 2,5 por padrão, ou o do plano. Sem carga inicial. A pesagem inicial oficial vem do perfil do plano.
- "Academia" do seed da rotina: sai de `COMPROMISSOS` em `src/server/rotina/seed.ts`. Para quem já tem, o seed da Meta apaga a série só se título, dias (1 a 5), hora 16:00 e duração 90 estiverem iguais ao original; senão mantém e grava em `settings` um aviso único que a Meta Hoje mostra.

## Regras puras (`src/lib/meta/`, sem I/O, com testes)

`tempo.ts` (dia civil e dia da semana em `America/Sao_Paulo`, `semanaDaMeta(data)` com semana 1 na data inicial do plano), `treinos.ts` (treino do dia, próximo treino), `totais.ts` (soma das refeições marcadas, meta com ajuste), `progressao.ts` (progressão dupla, seção 8), `peso.ts` (ritmos entre oficiais consecutivas, regra semanal com espera de 2 semanas e uma pendente, meta ativa, data estimada para a Meta 2 e faixa planejada de 20 a 24 semanas), `timer.ts` (restante a partir de `termina_em`), `formato.ts` (kcal com ponto de milhar, litros com vírgula). As funções recebem dados simples e devolvem objetos; os serviços só buscam e gravam.

## Contratos (API, todas por `rota()`, zod no servidor)

- `GET /api/meta/hoje?data=` resumo do dia (perfil com ajuste, refeições com feito, dia, treino do dia, peso atual, aviso da Academia).
- `PUT /api/meta/refeicoes/[id]/log` `{data, feito}`; `PUT /api/meta/dia` `{data, agua_ml? | agua_delta?, desfazer_agua?, creatina?, whey?, peso_opcional_kg?}` (água 0 a 10.000 ml no total, delta até 2.000).
- `GET /api/meta/treinos/[letra]` ficha com última sessão e sugestão por exercício; `POST /api/meta/sessoes` abre ou reaproveita; `PUT /api/meta/series` `{sessao_id, exercicio_id, numero, carga_kg 0..500, reps 1..50, concluida, variante?, chave_idem}`; `POST /api/meta/sessoes/[id]/concluir` devolve resumo (séries, volume, recordes); `GET /api/meta/exercicios/[id]/historico`.
- `POST /api/meta/pesagens` `{data, peso_kg 40..200, oficial, substituir?}` responde 409 com a pesagem existente quando já há oficial na semana e `substituir` não veio; `DELETE /api/meta/pesagens/[id]`; `POST /api/meta/medidas`; `POST /api/meta/ajustes/[id]` `{acao: aplicar|dispensar}`.
- Toda escrita que mexe em horário de lembrete usa `rota(..., { reconciliar: true })`.

## Telas

- Rotas `src/app/(app)/meta/{page,treino/page,dieta/page,progresso/page}.tsx` com `layout.tsx` (cabeçalho, controle segmentado com `Link`). Componentes em `src/components/telas/meta/`.
- Navegação: celular com Hoje, Agenda, Meta e o 4º destino de estudo de `menuDe(dono)` (para o dono é **Plano**, para os outros **Estudos**), mais o microfone; o resto em "Mais" (sheet espesso). Desktop: barra lateral com os destinos do mockup e, abaixo, os demais de `menuDe(dono)`; nenhum destino existente some.
- Visual da tela de estudo do dono: `/plano` e `/estudos` recebem o visual do mockup Estudos.

## Ameaças e cuidados

- IDOR: toda consulta por `id` filtra também por `user_id`. Teste negado obrigatório.
- Ferramentas do assistente validam no servidor (peso 40 a 200, água até 2.000 ml por chamada, carga 0 a 500, reps 1 a 50) e gravam por `gravarAcao` com desfazer. Nome de exercício ambíguo: a ferramenta devolve as opções e não grava.
- Fila offline: só `PUT /api/meta/series` com `chave_idem` entra na fila (lição 33).
- Lembretes: só para o dono da sessão; cancelar o envio agendado ao marcar a refeição.
- Nada de segredo no cliente; nada de `.env` lido.

## Critérios de aceite

1. Café e almoço do plano marcados: anéis com a soma deles sobre a meta diária do plano; à 0h de São Paulo o dia novo começa zerado.
2. Última sessão com todas as séries em reps_max a 60 kg, incremento 2,5: sugere 62,5 kg; com uma série abaixo, mantém 60 kg; sem histórico, "Defina a carga inicial"; sem múltiplo entre 2 e 5%, menor múltiplo acima de 2% com aviso.
3. Oficiais com ritmos 0,2 e 0,1 kg por semana: sugestão pendente "somar 250 kcal"; aplicar soma 250 kcal e o carboidrato correspondente à meta; nenhuma sugestão nova antes de 14 dias e de pesagens posteriores; peso da Hoje não conta; ritmo acima de 0,6 sugere tirar 200; as duas nunca juntas.
4. Timer de 120 s iniciado, tela bloqueada 90 s: ao voltar mostra cerca de 30 s.
5. Negado: `adicionar_agua` 2.500 ml, `registrar_peso` 30 kg, `registrar_carga` 60 reps recusadas sem gravar; rota da Meta com `id` de outro usuário dá 404 sem alterar; sem sessão, 401; usuário fora de OWNER_EMAILS não vê nem acessa a Meta.
6. Erro: rede caída ao marcar série, a série fica na fila e sincroniza uma vez; falha ao marcar refeição reverte o check.
7. Seed rodado duas vezes não duplica nem apaga.
8. Telas existentes: testes atuais passam sem mudar asserção de comportamento (seletores de navegação podem mudar).
9. Lint, typecheck, build, unit, integração e e2e verdes; layout em 390, 820, 1024, 1440, claro, escuro e movimento reduzido.

## Suposições (o Claude decidiu)

- Metas diárias = soma do plano, decisão do dono.
- 4º destino do celular segue `menuDe(dono)`: Plano para o dono.
- Meta só para quem recebe conteúdo pessoal.
- Inter por `next/font/google` (sem dependência nova); Geist sai.
- Tema manual por `data-tema` e destaque por `data-destaque` no `<html>`, lidos de `settings` no servidor (sem piscar).
- Leite integral e whey por rótulo médio; demais pela TACO.
- Plano por importação (`POST /api/meta/plano`), não por seed no build nem no primeiro acesso.

## Plano de tarefas

| Onda | Id    | Título                                           | Modelo       | Fundadora | Depende de          |
| ---- | ----- | ------------------------------------------------ | ------------ | --------- | ------------------- |
| 1    | T-001 | Sistema de design e navegação                    | sonnet alto  | sim       |                     |
| 1    | T-002 | Dados, seed e API da Meta                        | sonnet alto  | sim       |                     |
| 1    | T-003 | Regras puras da Meta                             | sonnet alto  | sim       |                     |
| 2    | T-004 | Telas Meta Hoje, Dieta e Progresso, card na Home | sonnet alto  | sim       | T-001, T-002, T-003 |
| 2    | T-005 | Tela Meta Treino                                 | sonnet alto  | não       | T-001, T-002, T-003 |
| 2    | T-006 | Restyle das telas existentes e Ajustes           | sonnet médio | não       | T-001, T-002        |
| 3    | T-007 | Lembretes da Meta                                | sonnet médio | não       | T-002, T-006        |
| 3    | T-008 | Assistente: 5 ferramentas                        | sonnet alto  | não       | T-002, T-003        |
| 3    | T-009 | Painel do assistente com o visual novo           | sonnet médio | não       | T-001               |

## Decisão do dono em 2026-12-02: horário do treino

O horário do treino vem do plano importado (`meta_treinos.horario_inicio` e `horario_fim`), escolhido pelo dono para não cobrir o bloco "Projeto" do plano AI. Lembrete do treino no horário de início. Todo texto de horário do treino vem do dado, nunca fixo. A Academia antiga do seed da rotina é encerrada na importação só se estiver igual à original (80 ou 90 min).
