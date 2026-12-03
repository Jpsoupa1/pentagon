import type { ItemSeguir } from "@/lib/a-seguir";
import { CabecalhoSecao } from "../../ui/Lista";
import s from "./ASeguir.module.css";

/** "A seguir": o que está em andamento e o que ainda vem no dia, numa lista agrupada. */
export function ASeguir({ itens }: { itens: ItemSeguir[] }) {
  return (
    <section aria-label="A seguir" className={s.secao}>
      <CabecalhoSecao titulo="A seguir" acao={{ rotulo: "Agenda", href: "/agenda" }} />
      {itens.length ? (
        <ul className={s.lista}>
          {itens.map((i) => (
            <li
              key={i.chave}
              className={s.linha}
              data-area={i.area}
              data-agora={i.agora || undefined}
            >
              <span className={s.hora}>{i.hora}</span>
              <span className={s.texto}>
                <span className={s.titulo}>{i.titulo}</span>
                <span className={s.subtitulo}>{i.subtitulo}</span>
              </span>
              <span className={s.ponto} aria-hidden />
            </li>
          ))}
        </ul>
      ) : (
        <p className={s.vazio}>Nada mais por hoje.</p>
      )}
    </section>
  );
}
