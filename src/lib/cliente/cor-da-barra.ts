import { corDaBarra, type Tema } from "../aparencia";

/** Troca o `content` das metas theme-color em runtime, para a barra seguir o tema de Ajustes. */
export function aplicarCorDaBarra(tema: Tema) {
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.content = corDaBarra(tema, meta.getAttribute("media"));
  });
}
