import type { ElementType, HTMLAttributes } from "react";

export type Espessura = "fino" | "regular" | "espesso";

type Props = HTMLAttributes<HTMLElement> & {
  /** Regular (e fino) para barras, grupos e acessórios; espesso para sheets e menus. */
  espessura?: Espessura;
  as?: "div" | "section" | "article" | "aside" | "header" | "nav" | "ul" | "li";
  /** Encolhe para 0,97 ao tocar e volta com mola. */
  toque?: boolean;
  /** Sobe 3 px ao passar o mouse. */
  eleva?: boolean;
};

/**
 * As classes globais de src/styles/vidro.css, para quem monta o className à mão.
 * Vidro é só da camada de navegação (ver o topo de vidro.css). Conteúdo usa <Cartao>.
 */
export function classesVidro(
  espessura: Espessura = "regular",
  opcoes: { toque?: boolean; eleva?: boolean; extra?: string } = {},
) {
  return [
    espessura === "espesso" ? "glass--sheet" : "glass",
    opcoes.toque && "toque",
    opcoes.eleva && "eleva",
    opcoes.extra,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Superfície de vidro. Não coloque outro Vidro dentro dele: dentro use --fill. */
export function Vidro({
  espessura = "regular",
  as = "div",
  toque,
  eleva,
  className,
  ...resto
}: Props) {
  const Tag: ElementType = as;
  return <Tag className={classesVidro(espessura, { toque, eleva, extra: className })} {...resto} />;
}
