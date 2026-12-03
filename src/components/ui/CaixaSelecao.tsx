"use client";

import type { ComponentProps, ReactNode } from "react";
import type { AreaId } from "@/lib/dominio";
import s from "./ui.module.css";

/** Check circular de 26 px. Marcado, fica na cor da `area` (sem área, na cor do destaque). */
export function CaixaSelecao({
  children,
  area,
  ...input
}: {
  children: ReactNode;
  area?: AreaId;
} & Omit<ComponentProps<"input">, "type">) {
  return (
    <label className={s.caixa} data-area={area}>
      <input type="checkbox" {...input} />
      <span className={s.caixaTexto}>{children}</span>
    </label>
  );
}
