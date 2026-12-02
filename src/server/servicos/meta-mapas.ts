import type {
  AjusteApi,
  DiaApi,
  ExercicioApi,
  MedidaApi,
  PerfilApi,
  PesagemApi,
  RefeicaoApi,
  SerieApi,
  SessaoApi,
  TreinoApi,
} from "@/lib/meta-api";
import type { StatusAjuste, TipoAjuste } from "@/lib/dominio";
import type {
  metaAjustes,
  metaDia,
  metaExercicios,
  metaMedidas,
  metaPerfil,
  metaPesagens,
  metaRefeicoes,
  metaSeriesLog,
  metaSessoes,
  metaTreinos,
} from "../db/schema";

// Linhas do banco (camelCase, numeric como texto, time com segundos) para o formato da API.

const num = (v: string) => Number(v);
const numOuNulo = (v: string | null) => (v === null ? null : Number(v));
const hm = (v: string) => v.slice(0, 5);
const iso = (d: Date) => d.toISOString();

export const perfilApi = (p: typeof metaPerfil.$inferSelect): PerfilApi => ({
  altura_cm: p.alturaCm,
  peso_inicial_kg: num(p.pesoInicialKg),
  data_inicial: p.dataInicial,
  meta1_kg: num(p.meta1Kg),
  meta1_data: p.meta1Data,
  meta2_kg: num(p.meta2Kg),
  ritmo2_min: num(p.ritmo2Min),
  ritmo2_max: num(p.ritmo2Max),
  kcal_dia: p.kcalDia,
  proteina_g: p.proteinaG,
  carbo_g: p.carboG,
  gordura_g: p.gorduraG,
  agua_ml: p.aguaMl,
  creatina_g: p.creatinaG,
  ajuste_kcal_aplicado: p.ajusteKcalAplicado,
  ajuste_carbo_aplicado: p.ajusteCarboAplicado,
  limiar_baixo: num(p.limiarBaixo),
  limiar_alto: num(p.limiarAlto),
  kcal_somar: p.kcalSomar,
  kcal_tirar: p.kcalTirar,
  lembrete_pesagem_ativo: p.lembretePesagemAtivo,
  lembrete_pesagem_horario: hm(p.lembretePesagemHorario),
  lembrete_creatina_ativo: p.lembreteCreatinaAtivo,
  lembrete_creatina_horario: hm(p.lembreteCreatinaHorario),
});

export const refeicaoApi = (r: typeof metaRefeicoes.$inferSelect): RefeicaoApi => ({
  id: r.id,
  chave: r.chave,
  ordem: r.ordem,
  nome: r.nome,
  horario: hm(r.horario),
  itens: r.itens,
  kcal: num(r.kcal),
  proteina_g: num(r.proteinaG),
  carbo_g: num(r.carboG),
  gordura_g: num(r.gorduraG),
  substituicoes: r.substituicoes,
  ativo: r.ativo,
  lembrete_ativo: r.lembreteAtivo,
  lembrete_horario: r.lembreteHorario ? hm(r.lembreteHorario) : null,
});

export const diaApi = (data: string, d?: typeof metaDia.$inferSelect): DiaApi => ({
  data,
  agua_ml: d?.aguaMl ?? 0,
  agua_historico: d?.aguaHistorico ?? [],
  creatina: d?.creatina ?? false,
  whey: d?.whey ?? false,
  peso_opcional_kg: d?.pesoOpcionalKg ? num(d.pesoOpcionalKg) : null,
});

export const treinoApi = (t: typeof metaTreinos.$inferSelect, exercicios: number): TreinoApi => ({
  id: t.id,
  letra: t.letra,
  nome: t.nome,
  dia_semana: t.diaSemana,
  horario_inicio: hm(t.horarioInicio),
  horario_fim: hm(t.horarioFim),
  lembrete_ativo: t.lembreteAtivo,
  exercicios,
});

export const exercicioApi = (e: typeof metaExercicios.$inferSelect): ExercicioApi => ({
  id: e.id,
  ordem: e.ordem,
  nome: e.nome,
  series: e.series,
  reps_min: e.repsMin,
  reps_max: e.repsMax,
  por_perna: e.porPerna,
  descanso_s: e.descansoS,
  incremento_kg: num(e.incrementoKg),
  variantes: e.variantes,
  apelidos: e.apelidos,
});

export const sessaoApi = (s: typeof metaSessoes.$inferSelect): SessaoApi => ({
  id: s.id,
  treino_id: s.treinoId,
  data: s.data,
  iniciado_em: iso(s.iniciadoEm),
  concluido_em: s.concluidoEm ? iso(s.concluidoEm) : null,
});

export const serieApi = (s: typeof metaSeriesLog.$inferSelect): SerieApi => ({
  id: s.id,
  sessao_id: s.sessaoId,
  exercicio_id: s.exercicioId,
  numero: s.numero,
  carga_kg: num(s.cargaKg),
  reps: s.reps,
  concluida: s.concluida,
  variante: s.variante,
  registrado_em: iso(s.registradoEm),
  chave_idem: s.chaveIdem,
});

export const pesagemApi = (p: typeof metaPesagens.$inferSelect): PesagemApi => ({
  id: p.id,
  data: p.data,
  peso_kg: num(p.pesoKg),
  oficial: p.oficial,
  origem: p.origem,
});

export const medidaApi = (m: typeof metaMedidas.$inferSelect): MedidaApi => ({
  id: m.id,
  data: m.data,
  braco_cm: numOuNulo(m.bracoCm),
  peito_cm: numOuNulo(m.peitoCm),
  cintura_cm: numOuNulo(m.cinturaCm),
  coxa_cm: numOuNulo(m.coxaCm),
});

export const ajusteApi = (a: typeof metaAjustes.$inferSelect): AjusteApi => ({
  id: a.id,
  data: a.data,
  tipo: a.tipo as TipoAjuste,
  kcal: a.kcal,
  carbo_g: a.carboG,
  status: a.status as StatusAjuste,
  decidido_em: a.decididoEm ? iso(a.decididoEm) : null,
  pesagem_base_id: a.pesagemBaseId,
});
