/**
 * Tipos simples da Meta. As regras de `src/lib/meta/` recebem e devolvem estes formatos e nunca
 * importam o schema do banco: o serviço converte as linhas (numeric vira number, timestamptz vira
 * Date) antes de chamar e grava o que vier de volta.
 */

/** Data local no formato `AAAA-MM-DD`, sem fuso. */
export type DataCivil = string;

/** Horário local no formato `HH:MM`. */
export type Horario = string;

export type Macros = {
  kcal: number;
  proteinaG: number;
  carboG: number;
  gorduraG: number;
};

export type RefeicaoDoPlano = Macros & {
  id: string;
  /** Refeição desligada no plano não entra na conta nem no "N de M". Ausente conta como ativa. */
  ativo?: boolean;
};

export type TreinoDoPlano = {
  letra: string;
  nome: string;
  /** 0 = domingo ... 6 = sábado, como em `src/lib/tempo.ts`. */
  diaSemana: number;
  horarioInicio: Horario;
  horarioFim: Horario;
};

export type PerfilMeta = {
  pesoInicialKg: number;
  dataInicial: DataCivil;
  meta1Kg: number;
  meta1Data: DataCivil;
  meta2Kg: number;
  ritmo2Min: number;
  ritmo2Max: number;
  kcalDia: number;
  proteinaG: number;
  carboG: number;
  gorduraG: number;
  aguaMl: number;
  creatinaG: number;
  ajusteKcalAplicado: number;
  ajusteCarboAplicado: number;
  limiarBaixo: number;
  limiarAlto: number;
  kcalSomar: number;
  kcalTirar: number;
};

export type SerieFeita = {
  cargaKg: number;
  reps: number;
  concluida: boolean;
};

export type Pesagem = {
  id?: string;
  data: DataCivil;
  pesoKg: number;
  /** Só as oficiais entram nos ritmos e na regra semanal. O peso opcional da Hoje não é oficial. */
  oficial: boolean;
};

export type TipoAjuste = "somar" | "tirar";

export type StatusAjuste = "pendente" | "aplicado" | "dispensado";

export type AjusteMeta = {
  data: DataCivil;
  tipo: TipoAjuste;
  kcal: number;
  carboG: number;
  status: StatusAjuste;
  /** Instante em que o dono aplicou ou dispensou; nulo enquanto pendente. */
  decididoEm: Date | null;
};
