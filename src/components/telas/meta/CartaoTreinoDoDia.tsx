import { formatarHora } from "@/lib/meta/formato";
import { proximoTreino } from "@/lib/meta/treinos";
import type { TreinoApi } from "@/lib/meta-api";
import { DIAS, diaDaSemana } from "@/lib/tempo";
import { Icone } from "../../shell/icones";
import { CabecalhoSecao, Linha, ListaAgrupada } from "../../ui/Lista";
import s from "./Hoje.module.css";

/** Lua do descanso: o conjunto de ícones do app ainda não tem uma. */
function Lua() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
    </svg>
  );
}

/**
 * Treino de hoje (letra, nome, horário e quantos exercícios) ou o descanso, com o próximo treino.
 * Os horários vêm da ficha: se ela mudar de horário, a célula acompanha.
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
      <section>
        <CabecalhoSecao titulo="Treino" />
        <ListaAgrupada>
          <Linha
            className={s.linhaTreino}
            href="/meta/treino"
            icone={
              <span className={s.iconeTreino}>
                <Icone nome="halter" tamanho={26} strokeWidth={2.2} />
              </span>
            }
            titulo={
              <>
                <span className="sr-only">Treino de hoje: </span>
                {treinoDoDia.letra} · {treinoDoDia.nome}
              </>
            }
            subtitulo={`${formatarHora(treinoDoDia.horario_inicio)} · ${n} ${n === 1 ? "exercício" : "exercícios"}`}
            chevron
          />
        </ListaAgrupada>
      </section>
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
    <section>
      <CabecalhoSecao titulo="Treino" />
      <ListaAgrupada>
        <Linha
          className={s.linhaTreino}
          href="/meta/treino"
          icone={
            <span className={s.iconeDescanso}>
              <Lua />
            </span>
          }
          titulo="Descanso hoje"
          subtitulo={
            proximo && quando
              ? `Próximo: ${proximo.treino.letra} · ${proximo.treino.nome}, ${quando} ${formatarHora(proximo.treino.horario_inicio)}`
              : undefined
          }
          chevron
        />
      </ListaAgrupada>
    </section>
  );
}
