"use client";

import type { ComponentProps } from "react";
import s from "./ui.module.css";

type Props = Omit<
  ComponentProps<"input">,
  "type" | "role" | "checked" | "onChange" | "children"
> & {
  ligado: boolean;
  aoMudar: (ligado: boolean) => void;
};

/**
 * Interruptor 51 x 31: input checkbox real com role="switch". O rótulo vem de aria-label ou
 * aria-labelledby. O aria-checked é redundante com o checked, mas deixa o estado legível por atributo.
 */
export function Interruptor({ ligado, aoMudar, className, ...resto }: Props) {
  return (
    <span className={[s.interruptor, className].filter(Boolean).join(" ")}>
      <input
        {...resto}
        type="checkbox"
        role="switch"
        checked={ligado}
        aria-checked={ligado}
        onChange={(e) => aoMudar(e.target.checked)}
      />
      <span className={s.trilho} aria-hidden />
    </span>
  );
}
