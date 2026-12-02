import type { Viewport } from "next";

/**
 * Viewport do PWA: escala fixa em 1, sem pinça nem zoom automático ao focar campo. O iOS nem
 * sempre obedece `user-scalable=no`; o resto do bloqueio vem do CSS global e do BloqueioDeZoom.
 * Bloquear o zoom fere a WCAG 1.4.4 de propósito (app pessoal); o texto segue o tamanho do sistema.
 */
export const VIEWPORT: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EEF0F6" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0C10" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};
