import { Icone, type NomeIcone } from "../../shell/icones";
import type { AreaId } from "@/lib/dominio";
import s from "./Ajustes.module.css";

/**
 * Quadrado colorido do app Ajustes do iOS: 29 px, raio 7. Só a tela de Ajustes usa. `area` escolhe
 * a cor pela variante -txt da área (`data-area`); sem `area`, o quadrado é cinza.
 */
export function IconeAjuste({ nome, area }: { nome: NomeIcone; area?: AreaId }) {
  return (
    <span className={s.quadrado} data-area={area} aria-hidden>
      <Icone nome={nome} tamanho={18} />
    </span>
  );
}
