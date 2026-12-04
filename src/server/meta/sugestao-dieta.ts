import { ALIMENTOS } from "./taco";

/**
 * Como cumprir um ajuste de calorias aplicado: a diferença de carboidrato vira gramas de arroz
 * cozido (TACO 4ª ed.), arredondadas para 10 g, no almoço. É uma sugestão; o plano das refeições
 * não é reescrito sozinho.
 */
export function sugestaoParaAjuste(ajuste: { tipo: "somar" | "tirar"; carbo_g: number }) {
  const arroz = ALIMENTOS.arroz_cozido;
  const gramas = Math.max(10, Math.round(ajuste.carbo_g / (arroz.carboG / 100) / 10) * 10);
  const kcal = Math.round((gramas * arroz.kcal) / 100);
  const carbo = Math.round((gramas * arroz.carboG) / 100);
  return {
    gramas,
    kcal,
    carboG: carbo,
    texto:
      ajuste.tipo === "somar"
        ? `Sugestão: some cerca de ${gramas} g de arroz cozido ao almoço (${carbo} g de carboidrato, ${kcal} kcal).`
        : `Sugestão: tire cerca de ${gramas} g de arroz cozido do almoço (${carbo} g de carboidrato, ${kcal} kcal).`,
  };
}
