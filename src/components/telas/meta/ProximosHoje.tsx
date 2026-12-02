import type { AreaId } from "@/lib/dominio";
import { PontoArea } from "../../ui/ChipArea";
import s from "./Proximos.module.css";

export type ItemProximo = { chave: string; hora: string; titulo: string; area: AreaId };

/** "Próximos" da Home: os três itens seguintes do dia (aulas, estudo, treino e refeições). */
export function ProximosHoje({ itens }: { itens: ItemProximo[] }) {
  if (itens.length === 0) return null;
  return (
    <section className={s.secao} aria-labelledby="proximos-titulo">
      <h2 id="proximos-titulo" className={s.titulo}>
        Próximos
      </h2>
      <ul className={`vidro-regular ${s.lista}`}>
        {itens.map((i) => (
          <li key={i.chave} className={s.linha}>
            <PontoArea area={i.area} />
            <span className={s.hora}>{i.hora}</span>
            <span className={s.texto}>{i.titulo}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
