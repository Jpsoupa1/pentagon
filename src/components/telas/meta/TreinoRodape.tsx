import { useEffect, useState } from "react";
import { Icone } from "@/components/shell/icones";
import { Botao } from "@/components/ui/Botao";
import { Vidro } from "@/components/ui/Vidro";
import { formatarRelogio } from "@/lib/meta/formato";
import type { EstadoDescanso } from "./treino-timer";
import s from "./Treino.module.css";

const ESTADO: Record<EstadoDescanso["fase"], string> = {
  parado: "",
  correndo: "Descanso em andamento",
  acabou: "Descanso acabou",
};

/** Quanto o aviso de fim do descanso fica na tela antes de a cápsula sumir. */
const AVISO_FIM_MS = 6000;

/**
 * Acessório do timer: uma cápsula de vidro de 52 px logo acima da barra de abas, com ícone, tempo,
 * rótulo e "Pular". Só existe enquanto há descanso: aparece ao marcar uma série e some ao fim, depois
 * de um aviso curto. O fim do descanso também vai para uma região `status` fixa e escondida: o leitor
 * de tela ouve o texto entrar, sem depender do som nem da cápsula acabando de nascer.
 */
export function TreinoRodape({
  descanso,
  aoPular,
}: {
  descanso: EstadoDescanso;
  aoPular: () => void;
}) {
  // O aviso de fim some sozinho; guardar de qual descanso vale a dispensa evita apagar o próximo.
  const [dispensado, setDispensado] = useState<number | null>(null);
  const { fase, terminaEm } = descanso;
  useEffect(() => {
    if (fase !== "acabou") return;
    const id = setTimeout(() => setDispensado(terminaEm), AVISO_FIM_MS);
    return () => clearTimeout(id);
  }, [fase, terminaEm]);

  const visivel = fase === "correndo" || (fase === "acabou" && dispensado !== terminaEm);
  return (
    <div className={s.acessorio}>
      <div role="status" className="sr-only">
        {visivel && fase === "acabou" ? "Descanso acabou, próxima série" : ""}
      </div>
      {visivel && (
        <Vidro className={s.timer} data-fase={fase}>
          <Icone nome="timer" tamanho={22} />
          <b className={s.tempo} role="timer" aria-label="Tempo de descanso">
            {formatarRelogio(descanso.restanteS)}
          </b>
          <span className={s.estado}>{ESTADO[fase]}</span>
          <Botao variante="secundario" pequeno onClick={aoPular}>
            Pular
          </Botao>
        </Vidro>
      )}
    </div>
  );
}
