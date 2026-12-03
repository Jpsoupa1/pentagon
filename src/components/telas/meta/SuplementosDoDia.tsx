"use client";

import { Interruptor } from "../../ui/Interruptor";
import { Linha } from "../../ui/Lista";

/**
 * Creatina e whey do pré treino: duas linhas com interruptor, para dentro da lista da célula de água.
 * O nome do interruptor vem do texto da própria linha.
 */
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
    <>
      <Linha
        titulo={<span id="creatina-rotulo">Creatina {creatinaG} g</span>}
        fim={
          <Interruptor
            ligado={creatina}
            aoMudar={(v) => aoAlternar("creatina", v)}
            aria-labelledby="creatina-rotulo"
          />
        }
      />
      <Linha
        titulo={<span id="whey-rotulo">Whey pré treino</span>}
        fim={
          <Interruptor
            ligado={whey}
            aoMudar={(v) => aoAlternar("whey", v)}
            aria-labelledby="whey-rotulo"
          />
        }
      />
    </>
  );
}
