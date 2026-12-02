import { fracaoDaMeta } from "@/lib/meta/totais";
import type { MetaDoDia, TotaisDoDia } from "@/lib/meta/totais";
import { formatarKcal } from "@/lib/meta/formato";
import { Anel } from "../../ui/Anel";
import { Vidro } from "../../ui/Vidro";
import s from "./Hoje.module.css";

/** Anéis do dia: calorias por fora (cor de destaque) e proteína por dentro (laranja), com os números ao lado. */
export function ResumoDoDia({ totais, meta }: { totais: TotaisDoDia; meta: MetaDoDia }) {
  const g = (n: number) => Math.round(n);
  return (
    <Vidro as="section" className={s.resumo} aria-label="Resumo do dia">
      <Anel
        tamanho={112}
        rotulo={`Calorias ${formatarKcal(totais.kcal)} de ${formatarKcal(meta.kcal)}. Proteína ${g(totais.proteinaG)} de ${g(meta.proteinaG)} gramas.`}
        aneis={[
          { valor: fracaoDaMeta(totais.kcal, meta.kcal), cor: "var(--destaque)" },
          { valor: fracaoDaMeta(totais.proteinaG, meta.proteinaG), cor: "var(--lembretes)" },
        ]}
      />
      <div className={s.resumoTexto}>
        <div className={s.valor}>
          <b>{formatarKcal(totais.kcal)}</b>
          <span> / {formatarKcal(meta.kcal)} kcal</span>
        </div>
        <div className={s.valor}>
          <b>{g(totais.proteinaG)} g</b>
          <span> / {g(meta.proteinaG)} g proteína</span>
        </div>
        <span className={s.apoio}>
          C {g(totais.carboG)} / {g(meta.carboG)} g · G {g(totais.gorduraG)} / {g(meta.gorduraG)} g
        </span>
      </div>
    </Vidro>
  );
}
