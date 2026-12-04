import { useId } from "react";
import { Icone } from "@/components/shell/icones";
import type { SerieFeitaApi } from "@/lib/meta-api";
import { formatarKg } from "@/lib/meta/formato";
import type { ExercicioDaFicha, LinhaSerie } from "./treino-regras";
import s from "./Treino.module.css";

/** Uma série da lista: número, última vez, campos de carga e repetições e o check de 44 px. */
export function TreinoLinhaSerie({
  linha,
  exercicio,
  ultima,
  bloqueada,
  aoEditar,
  aoFocar,
  aoSair,
  aoAlternar,
}: {
  linha: LinhaSerie;
  exercicio: ExercicioDaFicha;
  /** A mesma série (mesmo número) na última sessão, se existir. */
  ultima: SerieFeitaApi | undefined;
  /** Treino já concluído: nada mais se edita. */
  bloqueada: boolean;
  aoEditar: (campo: "carga" | "reps", valor: string) => void;
  aoFocar: () => void;
  aoSair: () => void;
  aoAlternar: () => void;
}) {
  const idErro = useId();
  const n = linha.numero;
  const perna = exercicio.por_perna ? " por perna" : "";
  const comErro = linha.erro ? idErro : undefined;
  return (
    <li className={s.serie}>
      <div role="group" aria-label={`Série ${n}`} className={s.linha}>
        <b className={s.numero}>{n}</b>
        <span className={s.ultima}>
          {ultima ? `${formatarKg(ultima.carga_kg)} × ${ultima.reps}` : "sem dado"}
        </span>
        <input
          className={s.campo}
          aria-label={`Carga da série ${n} em kg`}
          aria-invalid={linha.erro ? true : undefined}
          aria-describedby={comErro}
          inputMode="decimal"
          autoComplete="off"
          placeholder="kg"
          value={linha.carga}
          disabled={bloqueada}
          onChange={(e) => aoEditar("carga", e.target.value)}
          onFocus={aoFocar}
          onBlur={aoSair}
        />
        <input
          className={s.campo}
          aria-label={`Repetições${perna} da série ${n}`}
          aria-invalid={linha.erro ? true : undefined}
          aria-describedby={comErro}
          inputMode="numeric"
          autoComplete="off"
          placeholder={String(exercicio.reps_max)}
          value={linha.reps}
          disabled={bloqueada}
          onChange={(e) => aoEditar("reps", e.target.value)}
          onFocus={aoFocar}
          onBlur={aoSair}
        />
        <button
          type="button"
          className={s.check}
          aria-label={`Concluir série ${n}`}
          aria-pressed={linha.concluida}
          aria-disabled={linha.enviando || bloqueada}
          onClick={aoAlternar}
        >
          <Icone nome="check" tamanho={20} strokeWidth={3} />
        </button>
        {linha.erro && (
          <p id={idErro} role="alert" className={s.erro}>
            {linha.erro}
          </p>
        )}
      </div>
    </li>
  );
}
