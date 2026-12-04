import type { Viewport } from "next";
import { COR_DA_BARRA, type Tema } from "./aparencia";

/**
 * Viewport do PWA: escala fixa em 1, sem pinça nem zoom automático ao focar campo. O iOS nem
 * sempre obedece `user-scalable=no`; o resto do bloqueio vem do CSS global e do BloqueioDeZoom.
 * Bloquear o zoom fere a WCAG 1.4.4 de propósito (app pessoal); o texto segue o tamanho do sistema.
 */
const BASE = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
} satisfies Viewport;

/**
 * Viewport montado no servidor pela aparência do dono. O theme-color é o --bg de cada tema:
 * no Automático, uma meta por esquema do aparelho; em Claro ou Escuro, uma meta só, a do tema.
 */
export function viewportDoTema(tema: Tema): Viewport {
  if (tema === "claro") return { ...BASE, themeColor: COR_DA_BARRA.claro };
  if (tema === "escuro") return { ...BASE, themeColor: COR_DA_BARRA.escuro };
  return {
    ...BASE,
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: COR_DA_BARRA.claro },
      { media: "(prefers-color-scheme: dark)", color: COR_DA_BARRA.escuro },
    ],
  };
}
