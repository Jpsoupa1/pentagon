import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { classesVidro } from "./Vidro";
import s from "./ui.module.css";

/**
 * primario: vidro colorido (.glass-tinted). secundario: cápsula --fill. texto: só --tint-txt.
 * icone: círculo de vidro flutuante de 44 px (precisa de aria-label). iconePlano: o mesmo círculo
 * sem fundo, para dentro de um GrupoBotoes (nunca vidro sobre vidro). fantasma e claro são das telas antigas.
 */
type Variante = "primario" | "secundario" | "texto" | "icone" | "iconePlano" | "fantasma" | "claro";
type Base = { variante?: Variante; pequeno?: boolean; largo?: boolean; children: ReactNode };

function classes(v: Variante, pequeno?: boolean, largo?: boolean, extra?: string) {
  return [
    s.botao,
    s[v],
    v === "primario" && "glass-tinted",
    v === "icone" && classesVidro("regular"),
    pequeno && s.pequeno,
    largo && s.largo,
    extra,
  ]
    .filter(Boolean)
    .join(" ");
}

export function Botao({
  variante = "primario",
  pequeno,
  largo,
  className,
  type = "button",
  ...resto
}: Base & ComponentProps<"button">) {
  return <button type={type} className={classes(variante, pequeno, largo, className)} {...resto} />;
}

export function BotaoLink({
  variante = "secundario",
  pequeno,
  largo,
  className,
  ...resto
}: Base & ComponentProps<typeof Link>) {
  return <Link className={classes(variante, pequeno, largo, className)} {...resto} />;
}
