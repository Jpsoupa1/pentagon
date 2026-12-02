/** Texto de números feito à mão: não depende do ICU nem do idioma do servidor ou do aparelho. */

import type { Macros } from "./tipos";

function comMilhar(inteiro: number): string {
  return String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** `2243` vira `"2.243"`. Arredonda para inteiro. */
export function formatarKcal(kcal: number): string {
  const n = Math.round(kcal);
  return n < 0 ? `-${comMilhar(-n)}` : comMilhar(n);
}

/**
 * Litros com vírgula a partir de mililitros: `1750` vira `"1,75"`. Duas casas por padrão ("0,00",
 * "3,50"); a meta no mockup usa uma: `formatarLitros(3500, 1)` dá `"3,5"`.
 */
export function formatarLitros(ml: number, casas: 0 | 1 | 2 | 3 = 2): string {
  const passo = 10 ** (3 - casas);
  const escala = 10 ** casas;
  const n = Math.round(Math.abs(ml) / passo);
  const inteiro = Math.floor(n / escala);
  const sinal = ml < 0 && n > 0 ? "-" : "";
  if (casas === 0) return `${sinal}${inteiro}`;
  return `${sinal}${inteiro},${String(n % escala).padStart(casas, "0")}`;
}

/** Quilos com vírgula, até duas casas e sem zeros à direita: `64.5` vira `"64,5"`, `60` vira `"60"`. */
export function formatarKg(kg: number): string {
  const n = Math.round(Math.abs(kg) * 100);
  const inteiro = Math.floor(n / 100);
  const decimais = String(n % 100)
    .padStart(2, "0")
    .replace(/0+$/, "");
  const sinal = kg < 0 && n > 0 ? "-" : "";
  return `${sinal}${inteiro}${decimais ? `,${decimais}` : ""}`;
}

/** Segundos no relógio do descanso: `120` vira `"2:00"`, `30` vira `"0:30"`. */
export function formatarRelogio(segundos: number): string {
  const s = Math.max(0, Math.ceil(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Macros em uma linha: `"755 kcal, P 38, C 95, G 24"`. Tudo arredondado para inteiro. */
export function formatarMacros(m: Macros): string {
  const g = (n: number) => String(Math.round(n));
  return `${formatarKcal(m.kcal)} kcal, P ${g(m.proteinaG)}, C ${g(m.carboG)}, G ${g(m.gorduraG)}`;
}

/** Horário de relógio como se fala: `"06:45"` vira `"6h45"` e `"16:00"` vira `"16h00"`. */
export function formatarHora(hm: string): string {
  const [h, m] = hm.split(":");
  return `${Number(h)}h${m}`;
}

/** Data `AAAA-MM-DD` como `"01/12"`, ou `"01/12/2026"` com o ano. */
export function formatarData(data: string, comAno = false): string {
  const [a, m, d] = data.split("-");
  return comAno ? `${d}/${m}/${a}` : `${d}/${m}`;
}

/** Item de refeição em uma linha, sem depender de plural: `"Ovo mexido (3 un)"`, `"Arroz cozido (250 g)"`. */
export function formatarItem(item: { alimento: string; quantidade: number; unidade: string }) {
  const unidade = item.unidade === "unidade" ? "un" : item.unidade;
  return `${item.alimento} (${item.quantidade} ${unidade})`;
}
