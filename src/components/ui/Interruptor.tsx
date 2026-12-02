"use client";

import type { ComponentProps } from "react";
import s from "./ui.module.css";

type Props = Omit<ComponentProps<"button">, "onChange" | "role" | "aria-checked"> & {
  ligado: boolean;
  aoMudar: (ligado: boolean) => void;
};

/** Interruptor 52 x 32 (padrão switch do ARIA). O rótulo vem de aria-label ou aria-labelledby. */
export function Interruptor({ ligado, aoMudar, className, ...resto }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      className={[s.interruptor, className].filter(Boolean).join(" ")}
      onClick={() => aoMudar(!ligado)}
      {...resto}
    >
      <i aria-hidden />
    </button>
  );
}
