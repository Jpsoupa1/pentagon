import Link from "next/link";
import { formatarHora } from "@/lib/meta/formato";
import { proximoTreino } from "@/lib/meta/treinos";
import type { TreinoApi } from "@/lib/meta-api";
import { DIAS, diaDaSemana } from "@/lib/tempo";
import { Icone } from "../../shell/icones";
import { Chevron } from "./Chevron";
import s from "./Hoje.module.css";

/**
 * Treino de hoje (letra, nome, horário e quantos exercícios) ou o descanso, com o próximo treino.
 * Os horários vêm da ficha: se ela mudar de horário, o cartão acompanha.
 */
export function CartaoTreinoDoDia({
  data,
  treinoDoDia,
  treinos,
}: {
  data: string;
  treinoDoDia: TreinoApi | null;
  treinos: TreinoApi[];
}) {
  if (treinoDoDia) {
    const n = treinoDoDia.exercicios;
    return (
      <Link href="/meta/treino" className={`vidro-regular toque eleva ${s.treino}`}>
        <span className={s.treinoIcone}>
          <Icone nome="halter" tamanho={26} strokeWidth={2.2} />
        </span>
        <span className={s.treinoTexto}>
          <span className={s.treinoRotulo}>
            Treino de hoje · {formatarHora(treinoDoDia.horario_inicio)}
          </span>
          <span className={s.treinoNome}>
            {treinoDoDia.letra} · {treinoDoDia.nome}
          </span>
          <span className={s.treinoApoio}>
            {n} {n === 1 ? "exercício" : "exercícios"} · até {formatarHora(treinoDoDia.horario_fim)}
          </span>
        </span>
        <Chevron className={s.seta} />
      </Link>
    );
  }

  const proximo = proximoTreino(
    treinos.map((t) => ({ ...t, diaSemana: t.dia_semana })),
    data,
  );
  const quando = proximo
    ? proximo.emDias === 1
      ? "amanhã"
      : DIAS[diaDaSemana(proximo.data)].toLowerCase()
    : null;
  return (
    <Link href="/meta/treino" className={`vidro-regular toque eleva ${s.treino} ${s.descanso}`}>
      <span className={s.treinoIcone}>
        <Icone nome="timer" tamanho={26} strokeWidth={2.2} />
      </span>
      <span className={s.treinoTexto}>
        <span className={s.treinoRotulo}>Hoje</span>
        <span className={s.treinoNome}>Descanso</span>
        {proximo && quando && (
          <span className={s.treinoApoio}>
            Próximo treino: {proximo.treino.letra} · {proximo.treino.nome}, {quando} às{" "}
            {formatarHora(proximo.treino.horario_inicio)}
          </span>
        )}
      </span>
      <Chevron className={s.seta} />
    </Link>
  );
}
