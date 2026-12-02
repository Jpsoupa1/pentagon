"use client";

import { Vidro } from "../../ui/Vidro";
import s from "./Hoje.module.css";

/** Creatina e whey do pré treino: cada um liga e desliga, e o ligado fica roxo. */
export function SuplementosDoDia({
  creatina,
  whey,
  creatinaG,
  aoAlternar,
}: {
  creatina: boolean;
  whey: boolean;
  creatinaG: number;
  aoAlternar: (qual: "creatina" | "whey", valor: boolean) => void;
}) {
  return (
    <Vidro
      as="section"
      className={`${s.mini} ${s.suplementos}`}
      aria-labelledby="suplementos-titulo"
    >
      <h2 id="suplementos-titulo" className={s.miniRotulo}>
        Suplementos
      </h2>
      <button
        type="button"
        className={s.suplemento}
        aria-pressed={creatina}
        onClick={() => aoAlternar("creatina", !creatina)}
      >
        Creatina {creatinaG} g
      </button>
      <button
        type="button"
        className={s.suplemento}
        aria-pressed={whey}
        onClick={() => aoAlternar("whey", !whey)}
      >
        Whey pré treino
      </button>
    </Vidro>
  );
}
