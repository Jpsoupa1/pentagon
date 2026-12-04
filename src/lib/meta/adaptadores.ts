import type { AjusteApi, PerfilApi, PesagemApi, RefeicaoApi, TreinoApi } from "../meta-api";
import type { AjusteMeta, PerfilMeta, Pesagem, RefeicaoDoPlano, TreinoDoPlano } from "./tipos";

// Das respostas da API (snake_case) para os formatos das regras puras (camelCase). Telas e serviços
// usam estas funções em vez de montar os objetos à mão, para um campo novo entrar num lugar só.

export const perfilDaApi = (p: PerfilApi): PerfilMeta => ({
  pesoInicialKg: p.peso_inicial_kg,
  dataInicial: p.data_inicial,
  meta1Kg: p.meta1_kg,
  meta1Data: p.meta1_data,
  meta2Kg: p.meta2_kg,
  ritmo2Min: p.ritmo2_min,
  ritmo2Max: p.ritmo2_max,
  kcalDia: p.kcal_dia,
  proteinaG: p.proteina_g,
  carboG: p.carbo_g,
  gorduraG: p.gordura_g,
  aguaMl: p.agua_ml,
  creatinaG: p.creatina_g,
  ajusteKcalAplicado: p.ajuste_kcal_aplicado,
  ajusteCarboAplicado: p.ajuste_carbo_aplicado,
  limiarBaixo: p.limiar_baixo,
  limiarAlto: p.limiar_alto,
  kcalSomar: p.kcal_somar,
  kcalTirar: p.kcal_tirar,
});

export const refeicaoDoPlano = (r: RefeicaoApi): RefeicaoDoPlano => ({
  id: r.id,
  kcal: r.kcal,
  proteinaG: r.proteina_g,
  carboG: r.carbo_g,
  gorduraG: r.gordura_g,
  ativo: r.ativo,
});

export const treinoDoPlano = (t: TreinoApi): TreinoDoPlano => ({
  letra: t.letra,
  nome: t.nome,
  diaSemana: t.dia_semana,
  horarioInicio: t.horario_inicio,
  horarioFim: t.horario_fim,
});

export const pesagemDaApi = (p: PesagemApi): Pesagem => ({
  id: p.id,
  data: p.data,
  pesoKg: p.peso_kg,
  oficial: p.oficial,
});

export const ajusteDaApi = (a: AjusteApi): AjusteMeta => ({
  data: a.data,
  tipo: a.tipo,
  kcal: a.kcal,
  carboG: a.carbo_g,
  status: a.status,
  decididoEm: a.decidido_em ? new Date(a.decidido_em) : null,
});
