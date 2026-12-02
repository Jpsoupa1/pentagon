/** Leitura de números digitados em campos de texto (`inputMode="decimal"`), com vírgula ou ponto. */

export type LeituraNumero =
  { tipo: "vazio" } | { tipo: "valor"; valor: number } | { tipo: "invalido" };

/** Faixas aceitas pela API (`pesagemSchema`, `diaSchema` e `medidasSchema`). */
export const PESO_MIN_KG = 40;
export const PESO_MAX_KG = 200;
export const MEDIDA_MIN_CM = 10;
export const MEDIDA_MAX_CM = 300;

/** `"64,5"` e `"64.5"` viram 64,5. Texto em branco é "vazio"; letras, dois separadores e sinal são inválidos. */
export function lerDecimal(texto: string): LeituraNumero {
  const limpo = texto.trim();
  if (limpo === "") return { tipo: "vazio" };
  if (!/^\d{1,4}([.,]\d{1,2})?$/.test(limpo)) return { tipo: "invalido" };
  return { tipo: "valor", valor: Number(limpo.replace(",", ".")) };
}

export const pesoDentroDaFaixa = (kg: number) => kg >= PESO_MIN_KG && kg <= PESO_MAX_KG;
export const medidaDentroDaFaixa = (cm: number) => cm >= MEDIDA_MIN_CM && cm <= MEDIDA_MAX_CM;
