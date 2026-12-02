import type { SerieFeita } from "./tipos";

/** Salto de carga aceito, em fração da carga atual: de 2% a 5%. */
export const SALTO_MIN_PCT = 2;
export const SALTO_MAX_PCT = 5;

export type EntradaProgressao = {
  /** Séries previstas na ficha do exercício. */
  seriesPrevistas: number;
  repsMin: number;
  repsMax: number;
  /** Menor passo de carga do exercício (anilha disponível), em kg. */
  incrementoKg: number;
  /** Séries da última sessão concluída com este exercício. Null ou vazia: sem histórico. */
  ultimaSessao: readonly SerieFeita[] | null;
};

export type SugestaoProgressao =
  | { tipo: "definir" }
  | { tipo: "manter"; cargaKg: number }
  | {
      tipo: "subir";
      cargaKg: number;
      /** Nenhum múltiplo do incremento cabe entre 2% e 5%: o salto passou de 5% e a tela avisa. */
      saltoMaior: boolean;
    };

/** Limites plausíveis; a carga é a mesma do servidor com folga (a API aceita até 500). */
const CARGA_MAX_KG = 1000;
const INCREMENTO_MAX_KG = 50;

/** Número finito dentro de [min, max]. NaN e Infinity ficam de fora. */
const entre = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max;

/** Centésimos de quilo: toda a conta de carga é feita em inteiros, sem erro de ponto flutuante. */
const centi = (kg: number) => Math.round(kg * 100);

/**
 * Progressão dupla. Olha só as séries concluídas da última sessão:
 * * sem histórico: `definir` (a tela diz "Defina a carga inicial");
 * * todas as séries previstas feitas no `repsMax`: `subir` o menor múltiplo do incremento que fique
 *   entre 2% e 5% da carga; se nenhum couber, o menor acima de 2%, com `saltoMaior`;
 * * senão: `manter` a carga.
 * A carga de referência é a maior da sessão (séries mais leves de aquecimento não puxam para baixo).
 */
export function sugerirProgressao(entrada: EntradaProgressao): SugestaoProgressao {
  // Série fora dos limites do servidor (carga 0 a 1000, reps >= 1) ou não finita não vale como histórico.
  const feitas = (entrada.ultimaSessao ?? []).filter(
    (s) => s.concluida && entre(s.cargaKg, 0, CARGA_MAX_KG) && entre(s.reps, 1, Number.MAX_VALUE),
  );
  if (feitas.length === 0) return { tipo: "definir" };

  // reduce, não Math.max(...lista): o spread estoura a pilha com listas enormes.
  const cargaKg = feitas.reduce((maior, s) => Math.max(maior, s.cargaKg), 0);
  // Ficha inválida nunca sobe: sem faixa, sem séries previstas ou sem passo de carga plausível.
  const fichaValida =
    entre(entrada.seriesPrevistas, 1, Number.MAX_VALUE) &&
    entre(entrada.repsMax, 1, Number.MAX_VALUE) &&
    entre(entrada.incrementoKg, 0, INCREMENTO_MAX_KG) &&
    entrada.incrementoKg > 0;
  const completa =
    fichaValida &&
    feitas.length >= entrada.seriesPrevistas &&
    feitas.every((s) => s.reps >= entrada.repsMax);
  if (!completa) return { tipo: "manter", cargaKg };

  return { tipo: "subir", ...saltoDeCarga(cargaKg, entrada.incrementoKg) };
}

/** Nova carga e se o salto passou de 5%. Carga zero (peso do corpo) sobe um incremento sem aviso. */
function saltoDeCarga(
  cargaKg: number,
  incrementoKg: number,
): { cargaKg: number; saltoMaior: boolean } {
  const carga = centi(cargaKg);
  const passo = centi(incrementoKg);
  if (carga === 0) return { cargaKg: incrementoKg, saltoMaior: false };

  // Menor número de passos que chega a 2%: passos * passo >= carga * 2 / 100.
  const passos = Math.max(1, Math.ceil((carga * SALTO_MIN_PCT) / (100 * passo)));
  const salto = passos * passo;
  return {
    cargaKg: (carga + salto) / 100,
    saltoMaior: salto * 100 > carga * SALTO_MAX_PCT,
  };
}
