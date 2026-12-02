import { Icone } from "@/components/shell/icones";
import { Vidro } from "@/components/ui/Vidro";
import { formatarRelogio } from "@/lib/meta/formato";
import type { EstadoDescanso } from "./treino-timer";
import s from "./Treino.module.css";

const ESTADO: Record<EstadoDescanso["fase"], string> = {
  parado: "Toque no check para iniciar",
  correndo: "Descanso em andamento",
  acabou: "Descanso acabou",
};

/**
 * Rodapé fixo: relógio do descanso, Pular e Concluir. O texto do estado é uma região `status`
 * (aria-live polite): quem usa leitor de tela ouve o fim do descanso sem depender de som.
 */
export function TreinoRodape({
  descanso,
  descansoPadraoS,
  concluido,
  concluindo,
  aoPular,
  aoConcluir,
}: {
  descanso: EstadoDescanso;
  /** Descanso do exercício aberto, mostrado enquanto nenhum está correndo. */
  descansoPadraoS: number;
  concluido: boolean;
  concluindo: boolean;
  aoPular: () => void;
  aoConcluir: () => void;
}) {
  const segundos = descanso.fase === "parado" ? descansoPadraoS : descanso.restanteS;
  return (
    <div className={s.rodape}>
      <Vidro className={s.timer} data-fase={descanso.fase}>
        <Icone nome="timer" tamanho={22} />
        <div className={s.relogio}>
          <b className={s.tempo} role="timer" aria-label="Tempo de descanso">
            {formatarRelogio(segundos)}
          </b>
          <span className={s.estado} role="status">
            {concluido && descanso.fase === "parado" ? "Treino concluído" : ESTADO[descanso.fase]}
            {descanso.fase === "acabou" && <span className="sr-only">, próxima série</span>}
          </span>
        </div>
        <button
          type="button"
          className={s.pular}
          disabled={descanso.fase === "parado"}
          onClick={aoPular}
        >
          Pular
        </button>
      </Vidro>
      <button
        type="button"
        className={`${s.concluir} toque`}
        disabled={concluindo}
        onClick={aoConcluir}
      >
        {concluido ? "Ver resumo" : "Concluir"}
      </button>
    </div>
  );
}
