import { addDias, difDias } from "../tempo";
import { diaCivil } from "./tempo";
import type { AjusteMeta, DataCivil, PerfilMeta, Pesagem, TipoAjuste } from "./tipos";

/** Dias entre aplicar ou dispensar um ajuste e a próxima sugestão possível. */
export const ESPERA_DIAS = 14;

/** Estimativa de data além de 10 anos não é estimativa. */
const DIAS_ESTIMATIVA_MAX = 3650;

/** Faixa planejada da Meta 2, em semanas depois da Meta 1. */
export const SEMANAS_META2_MIN = 20;
export const SEMANAS_META2_MAX = 24;

export type Ritmo = {
  /** Data da pesagem oficial anterior e da seguinte. */
  de: DataCivil;
  ate: DataCivil;
  dias: number;
  /** Quilos por semana (positivo ganha, negativo perde), com 3 casas: é o valor que as regras comparam. */
  kgPorSemana: number;
};

export type SugestaoAjuste = {
  tipo: TipoAjuste;
  kcal: number;
  carboG: number;
  /** Última pesagem oficial considerada, para gravar em `meta_ajustes.pesagem_base_id`. */
  pesagemBaseId: string | null;
};

type PerfilDaRegra = Pick<PerfilMeta, "limiarBaixo" | "limiarAlto" | "kcalSomar" | "kcalTirar">;

/** Carboidrato de um ajuste de calorias, a 4 kcal por grama: 250 kcal são 62 g e 200 kcal são 50 g. */
export function carboDoAjuste(kcal: number): number {
  return Math.floor(kcal / 4);
}

/** Só as oficiais, da mais antiga para a mais recente. O peso opcional da Hoje nunca entra. */
function soOficiais(pesagens: readonly Pesagem[]): Pesagem[] {
  return pesagens.filter((p) => p.oficial).sort((a, b) => a.data.localeCompare(b.data));
}

/** Quilos por semana entre duas pesagens, ou null se forem do mesmo dia (ou fora de ordem). */
function ritmoEntre(antes: Pesagem, depois: Pesagem): Ritmo | null {
  const dias = difDias(antes.data, depois.data);
  if (dias <= 0) return null;
  // Em centésimos de quilo: 64,5 e 76,6 diferem exatamente 20, sem 0,1999999.
  const difCenti = Math.round(depois.pesoKg * 100) - Math.round(antes.pesoKg * 100);
  const kgPorSemana = Math.round(((difCenti * 7) / dias / 100) * 1000) / 1000;
  return { de: antes.data, ate: depois.data, dias, kgPorSemana };
}

/**
 * Ritmo entre cada par de oficiais consecutivas: diferença de peso dividida pelos dias, vezes 7.
 * Aceita intervalos irregulares (5, 9, 13 dias). Pares na mesma data são ignorados.
 */
export function ritmosSemanais(oficiais: readonly Pesagem[]): Ritmo[] {
  const lista = soOficiais(oficiais);
  const ritmos: Ritmo[] = [];
  for (let i = 1; i < lista.length; i++) {
    const ritmo = ritmoEntre(lista[i - 1], lista[i]);
    if (ritmo) ritmos.push(ritmo);
  }
  return ritmos;
}

/**
 * Ritmo real recente em kg por semana: variação entre a oficial de `janela` pesagens atrás e a
 * última, dividida pelos dias. Null com menos de duas oficiais. Alimenta `dataEstimada`.
 */
export function ritmoRecente(oficiais: readonly Pesagem[], janela = 2): number | null {
  const lista = soOficiais(oficiais);
  if (lista.length < 2) return null;
  const inicio = lista[Math.max(0, lista.length - 1 - janela)];
  return ritmoEntre(inicio, lista[lista.length - 1])?.kgPorSemana ?? null;
}

/**
 * Regra semanal do ajuste de calorias. Devolve no máximo uma sugestão:
 * * só pesagens oficiais, até `hoje`;
 * * com uma sugestão pendente, nada novo;
 * * depois de aplicar ou dispensar, só contam pesagens com data posterior à decisão e nada sai
 *   antes de 14 dias da decisão;
 * * os dois últimos ritmos abaixo do limiar baixo: somar; o último acima do alto: tirar.
 *   O último ritmo não está abaixo e acima ao mesmo tempo, então as duas nunca saem juntas.
 */
export function avaliarRegraSemanal(entrada: {
  oficiais: readonly Pesagem[];
  perfil: PerfilDaRegra;
  ajustes: readonly AjusteMeta[];
  hoje: DataCivil;
}): SugestaoAjuste | null {
  const { perfil, ajustes, hoje } = entrada;
  if (ajustes.some((a) => a.status === "pendente")) return null;

  // Decisão com instante inválido (Date de NaN) é ignorada: o Intl lançaria erro ao formatar.
  const decisoes = ajustes
    .filter((a) => a.status === "aplicado" || a.status === "dispensado")
    .filter((a) => a.decididoEm === null || !Number.isNaN(a.decididoEm.getTime()))
    .map((a) => (a.decididoEm ? diaCivil(a.decididoEm) : a.data))
    .sort();
  const ultimaDecisao = decisoes.at(-1) ?? null;
  // `!(... >= ...)` e não `< ...`: com data inválida a diferença é NaN e a espera vale (nega por padrão).
  if (ultimaDecisao && !(difDias(ultimaDecisao, hoje) >= ESPERA_DIAS)) return null;

  const validas = soOficiais(entrada.oficiais).filter(
    (p) => p.data <= hoje && (!ultimaDecisao || p.data > ultimaDecisao),
  );
  const ritmos = ritmosSemanais(validas);
  const ultimo = ritmos.at(-1);
  if (!ultimo) return null;

  const pesagemBaseId = validas.at(-1)?.id ?? null;

  if (ultimo.kgPorSemana > perfil.limiarAlto) {
    return {
      tipo: "tirar",
      kcal: perfil.kcalTirar,
      carboG: carboDoAjuste(perfil.kcalTirar),
      pesagemBaseId,
    };
  }

  const penultimo = ritmos.at(-2);
  if (
    penultimo &&
    ultimo.kgPorSemana < perfil.limiarBaixo &&
    penultimo.kgPorSemana < perfil.limiarBaixo
  ) {
    return {
      tipo: "somar",
      kcal: perfil.kcalSomar,
      carboG: carboDoAjuste(perfil.kcalSomar),
      pesagemBaseId,
    };
  }
  return null;
}

/** Novos totais de ajuste do perfil depois de aplicar uma sugestão (somar entra positivo, tirar negativo). */
export function aplicarAjuste(
  perfil: Pick<PerfilMeta, "ajusteKcalAplicado" | "ajusteCarboAplicado">,
  ajuste: Pick<AjusteMeta, "tipo" | "kcal" | "carboG">,
): Pick<PerfilMeta, "ajusteKcalAplicado" | "ajusteCarboAplicado"> {
  const sinal = ajuste.tipo === "somar" ? 1 : -1;
  return {
    ajusteKcalAplicado: perfil.ajusteKcalAplicado + sinal * ajuste.kcal,
    ajusteCarboAplicado: perfil.ajusteCarboAplicado + sinal * ajuste.carboG,
  };
}

export type MetaAtiva = {
  meta: 1 | 2;
  alvoKg: number;
  /** Prazo da Meta 1; a Meta 2 não tem prazo fixo, só estimativa (`dataEstimada`). */
  dataAlvo: DataCivil | null;
};

/**
 * Meta 1 até bater o peso dela ou passar o prazo; depois, Meta 2. `pesoAtual` null (sem pesagem)
 * só pode virar Meta 2 pela data. Quem chama decide se `pesoAtual` é a última oficial ou o maior
 * peso já oficial, para a meta não voltar atrás se o peso cair depois de bater a Meta 1.
 */
export function metaAtiva(
  perfil: Pick<PerfilMeta, "meta1Kg" | "meta1Data" | "meta2Kg">,
  pesoAtual: number | null,
  hoje: DataCivil,
): MetaAtiva {
  const bateuPeso =
    pesoAtual !== null && Math.round(pesoAtual * 100) >= Math.round(perfil.meta1Kg * 100);
  const passouPrazo = hoje > perfil.meta1Data;
  if (bateuPeso || passouPrazo) return { meta: 2, alvoKg: perfil.meta2Kg, dataAlvo: null };
  return { meta: 1, alvoKg: perfil.meta1Kg, dataAlvo: perfil.meta1Data };
}

/**
 * Data em que o peso chega ao alvo se o ritmo recente (kg por semana) se mantiver. Null sem ritmo
 * positivo ou com estimativa além de 10 anos, porque não há como estimar. Peso já no alvo ou acima:
 * hoje.
 */
export function dataEstimada(
  pesoAtual: number,
  alvoKg: number,
  ritmoKgSemana: number | null,
  hoje: DataCivil,
): { data: DataCivil; dias: number } | null {
  const faltaCenti = Math.round(alvoKg * 100) - Math.round(pesoAtual * 100);
  if (faltaCenti <= 0) return { data: hoje, dias: 0 };
  if (ritmoKgSemana === null || !Number.isFinite(ritmoKgSemana) || ritmoKgSemana <= 0) return null;
  // O 1e-9 evita que 7,0000000001 dias vire 8 por ruído de ponto flutuante.
  const dias = Math.ceil((faltaCenti / 100 / ritmoKgSemana) * 7 - 1e-9);
  // Ritmo quase zero ou entrada não finita dá datas absurdas (ou "NaN-NaN-NaN"): sem estimativa.
  if (!Number.isFinite(dias) || dias > DIAS_ESTIMATIVA_MAX) return null;
  return { data: addDias(hoje, dias), dias };
}

/** Janela planejada da Meta 2: de 20 a 24 semanas depois do prazo da Meta 1. */
export function faixaPlanejadaMeta2(dataMeta1: DataCivil): { de: DataCivil; ate: DataCivil } {
  return {
    de: addDias(dataMeta1, SEMANAS_META2_MIN * 7),
    ate: addDias(dataMeta1, SEMANAS_META2_MAX * 7),
  };
}
