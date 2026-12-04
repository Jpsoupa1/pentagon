import { formatarKcal } from "@/lib/meta/formato";
import { fracaoDaMeta } from "@/lib/meta/totais";
import type { MetaDoDia, TotaisDoDia } from "@/lib/meta/totais";
import { BarraProgresso } from "../../ui/BarraProgresso";
import { Celula } from "../../ui/Lista";
import s from "./Hoje.module.css";

const g = (n: number) => Math.round(n);

/** Energia do dia: calorias (verde da Meta) e proteína (laranja), com as barras, e carboidrato e gordura em rodapé. */
export function ResumoDoDia({ totais, meta }: { totais: TotaisDoDia; meta: MetaDoDia }) {
  return (
    <Celula aria-label="Resumo do dia" className={s.resumo}>
      <div className={s.metricas}>
        <div className={s.metrica} data-area="meta">
          <span className={s.rotulo}>Calorias</span>
          <span className={s.numero}>{formatarKcal(totais.kcal)}</span>
          <span className={s.de}>de {formatarKcal(meta.kcal)} kcal</span>
          <BarraProgresso valor={fracaoDaMeta(totais.kcal, meta.kcal)} rotulo="Calorias do dia" />
        </div>
        <div className={s.metrica} data-area="lembretes">
          <span className={s.rotulo}>Proteína</span>
          <span className={s.numero}>{g(totais.proteinaG)} g</span>
          <span className={s.de}>de {g(meta.proteinaG)} g</span>
          <BarraProgresso
            valor={fracaoDaMeta(totais.proteinaG, meta.proteinaG)}
            rotulo="Proteína do dia"
          />
        </div>
      </div>
      <div className={s.separador} />
      <div className={s.macros}>
        <span>
          Carboidrato {g(totais.carboG)} de {g(meta.carboG)} g
        </span>
        <span>
          Gordura {g(totais.gorduraG)} de {g(meta.gorduraG)} g
        </span>
      </div>
    </Celula>
  );
}
