import { Celula } from "../../ui/Lista";
import { iniciais } from "./iniciais";
import s from "./Ajustes.module.css";

/** Célula de perfil: avatar de 60 px com as iniciais, nome e descrição. */
export function CelulaPerfil({ nome, descricao }: { nome: string; descricao?: string }) {
  return (
    <Celula className={s.perfil}>
      <span className={s.avatar} aria-hidden>
        {iniciais(nome)}
      </span>
      <span className={s.perfilTextos}>
        <span className={s.perfilNome}>{nome}</span>
        {descricao && <span className={s.perfilDescricao}>{descricao}</span>}
      </span>
    </Celula>
  );
}
