import type { ComponentProps } from "react";
import s from "./ui.module.css";

type Props = ComponentProps<"input"> & {
  /** Linha de formulário (como "Peso de hoje"): sem fundo, alinhado à direita, em --label-2. */
  linha?: boolean;
};

/** Campo de texto: fundo --fill, raio 12, 44 px, 17 px. Precisa de rótulo (label, aria-label ou aria-labelledby). */
export function Campo({ linha, className, ...resto }: Props) {
  return (
    <input
      className={[linha ? s.campoLinha : s.campoTexto, className].filter(Boolean).join(" ")}
      {...resto}
    />
  );
}
