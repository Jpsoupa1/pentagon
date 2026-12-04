import { corDaBarra, type Tema } from "../aparencia";

/**
 * Troca o `content` das metas theme-color em runtime, para a barra seguir o tema de Ajustes sem
 * recarregar. O servidor já entrega o valor certo para o tema salvo: aqui só vale a troca depois.
 * Meta sem `media` (tema Claro ou Escuro vindo do servidor) no Automático segue o aparelho.
 */
export function aplicarCorDaBarra(tema: Tema) {
  const escuroNoAparelho = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const media = meta.getAttribute("media") ?? (escuroNoAparelho ? "dark" : null);
    meta.content = corDaBarra(tema, media);
  });
}
