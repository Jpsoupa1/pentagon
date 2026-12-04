"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { DIAS_CURTOS, diaDaSemana } from "@/lib/tempo";
import s from "../Agenda.module.css";
import { nomeDoDia, trocarSemana } from "./dia";

const DESLIZE_MIN_PX = 60;

function Seta({ sentido }: { sentido: -1 | 1 }) {
  return (
    <svg width="9" height="15" viewBox="0 0 8 14" aria-hidden>
      <path
        d={sentido === -1 ? "M7 1L1 7l6 6" : "M1 1l6 6-6 6"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Faixa de segunda a domingo no estilo do app Calendário. Tocar num dia chama `aoEscolher`;
 * as setas e o deslize para os lados levam para a mesma posição da semana anterior ou da próxima.
 */
export function FaixaDaSemana({
  dias,
  dia,
  hoje,
  aoEscolher,
}: {
  dias: string[];
  dia: string;
  hoje: string | null;
  aoEscolher: (dia: string) => void;
}) {
  const router = useRouter();
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const irParaSemana = (sentido: -1 | 1) =>
    router.push(`/agenda?dia=${trocarSemana(dia, sentido)}`);

  return (
    <div
      className={s.faixa}
      onTouchStart={(e) => {
        const t = e.touches[0];
        inicio.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        const ini = inicio.current;
        inicio.current = null;
        if (!ini) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - ini.x;
        // Só conta o gesto mais horizontal que vertical e longo o bastante.
        if (Math.abs(dx) < DESLIZE_MIN_PX || Math.abs(dx) < 2 * Math.abs(t.clientY - ini.y)) return;
        irParaSemana(dx < 0 ? 1 : -1);
      }}
    >
      <div className={s.navegacao}>
        <Link
          className={s.seta}
          href={`/agenda?dia=${trocarSemana(dia, -1)}`}
          aria-label="Semana anterior"
        >
          <Seta sentido={-1} />
        </Link>
        <Link className={s.hojeLink} href="/agenda">
          Hoje
        </Link>
        <Link
          className={s.seta}
          href={`/agenda?dia=${trocarSemana(dia, 1)}`}
          aria-label="Próxima semana"
        >
          <Seta sentido={1} />
        </Link>
      </div>
      <div className={s.dias} role="group" aria-label="Dias da semana">
        {dias.map((d) => (
          <button
            key={d}
            type="button"
            className={s.botaoDia}
            aria-label={d === hoje ? `${nomeDoDia(d)}, hoje` : nomeDoDia(d)}
            aria-current={d === dia ? "true" : undefined}
            data-hoje={d === hoje || undefined}
            onClick={() => aoEscolher(d)}
          >
            <span className={s.diaLetra} aria-hidden>
              {DIAS_CURTOS[diaDaSemana(d)]}
            </span>
            <span className={s.diaNumero} aria-hidden>
              {Number(d.slice(8))}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
