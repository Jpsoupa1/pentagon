import type { ReactNode } from "react";
import { AbrirEdicao, type AlvoEdicao } from "../../shell/EditarOcorrencia";
import s from "./Aulas.module.css";

/** Linha de ListaAgrupada com o dia à esquerda, o horário e o local; com `editar` o horário abre a edição do compromisso. */
export function LinhaDeHorario({
  dia,
  horario,
  local,
  editar,
}: {
  dia: ReactNode;
  horario: ReactNode;
  local?: string;
  editar?: AlvoEdicao;
}) {
  return (
    <li className={s.linha}>
      <div className={s.corpo}>
        <span className={s.rotulo}>{dia}</span>
        <span className={s.texto}>
          {editar ? <AbrirEdicao alvo={editar}>{horario}</AbrirEdicao> : <span>{horario}</span>}
          {local && <span className={s.detalhe}>{local}</span>}
        </span>
      </div>
    </li>
  );
}
