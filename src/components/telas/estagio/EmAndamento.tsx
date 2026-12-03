import { Celula } from "../../ui/Lista";
import s from "./EmAndamento.module.css";

/** O expediente de agora: título, descrição e etiquetas em cápsulas. */
export function EmAndamento({
  titulo,
  descricao,
  etiquetas,
}: {
  titulo: string;
  descricao?: string | null;
  etiquetas: string[];
}) {
  return (
    <Celula aria-labelledby="em-andamento" data-area="estagio" className={s.celula}>
      <h2 id="em-andamento" className={s.rotulo}>
        Em andamento
      </h2>
      <p className={s.titulo}>{titulo}</p>
      {descricao && <p className={s.descricao}>{descricao}</p>}
      {etiquetas.length > 0 && (
        <ul className={s.etiquetas} aria-label="Etiquetas">
          {etiquetas.map((e) => (
            <li key={e} className={s.etiqueta}>
              {e}
            </li>
          ))}
        </ul>
      )}
    </Celula>
  );
}
