// Geometria dos anéis concêntricos (viewBox 76x76, como nos mockups da Home).

export const VIEWBOX_ANEL = 76;
/** Espessura de cada anel, de fora para dentro. Do quarto em diante repete a última. */
const ESPESSURAS = [9, 7, 5];
const FOLGA = 4;
const MARGEM = 1.5;

export type GeometriaAnel = { raio: number; espessura: number };

/** Raio e espessura de cada anel, o primeiro encostado na margem e os outros dentro, com folga de 4. */
export function geometriaDosAneis(quantidade: number): GeometriaAnel[] {
  const aneis: GeometriaAnel[] = [];
  let borda = VIEWBOX_ANEL / 2 - MARGEM;
  for (let i = 0; i < quantidade; i++) {
    const espessura = ESPESSURAS[Math.min(i, ESPESSURAS.length - 1)];
    const raio = borda - espessura / 2;
    if (raio <= espessura / 2) break;
    aneis.push({ raio, espessura });
    borda = raio - espessura / 2 - FOLGA;
  }
  return aneis;
}

/** Fração de 0 a 1; valor inválido vira 0. */
export function fracao(valor: number) {
  return Number.isFinite(valor) ? Math.min(1, Math.max(0, valor)) : 0;
}
