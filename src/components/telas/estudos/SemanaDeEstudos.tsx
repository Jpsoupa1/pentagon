import type { CSSProperties } from "react";
import type { BarraDoDia } from "@/lib/estudos-semana";
import { Celula } from "../../ui/Lista";
import s from "./SemanaDeEstudos.module.css";

/** Sete barras verticais de 6 px, segunda a domingo, com a letra do dia embaixo. */
export function SemanaDeEstudos({ barras, total }: { barras: BarraDoDia[]; total: string }) {
  return (
    <Celula aria-labelledby="semana-de-estudos" data-area="estudos">
      <div className={s.topo}>
        <h2 id="semana-de-estudos" className={s.titulo}>
          Semana
        </h2>
        <span className={s.total}>{total}</span>
      </div>
      <ul className={s.barras}>
        {barras.map((b) => (
          <li key={b.rotulo} className={s.dia} role="img" aria-label={b.rotulo}>
            <span className={s.trilha} aria-hidden>
              <span className={s.preenchida} style={{ "--altura": b.altura } as CSSProperties} />
            </span>
            <span className={s.letra} aria-hidden>
              {b.letra}
            </span>
          </li>
        ))}
      </ul>
    </Celula>
  );
}
