import type { CSSProperties } from "react";
import s from "./ui.module.css";

/** Barra fina de progresso. A cor vem de `data-area` do ancestral ou, sem área, do destaque. */
export function BarraProgresso({
  valor,
  rotulo,
  escura,
}: {
  /** De 0 a 1 */
  valor: number;
  rotulo: string;
  escura?: boolean;
}) {
  const pct = Math.round(Math.min(1, Math.max(0, Number.isFinite(valor) ? valor : 0)) * 100);
  return (
    <div
      className={[s.barra, escura && s.barraEscura].filter(Boolean).join(" ")}
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <span style={{ "--falta": `${pct - 100}%` } as CSSProperties} />
    </div>
  );
}
