import Link from "next/link";
import type { ItemMetaDoDia } from "@/lib/meta/linha-do-dia";
import { LinhaAgenda } from "../../ui/LinhaAgenda";
import s from "./LinhaDaMeta.module.css";

/** Refeição, treino ou descanso na "Linha do dia" da Home: mesma linha da agenda, e o título leva à Meta. */
export function LinhaDaMeta({ item, passada }: { item: ItemMetaDoDia; passada: boolean }) {
  const destino = item.tipo === "refeicao" ? "/meta" : "/meta/treino";
  const meta =
    item.tipo === "refeicao"
      ? item.feito
        ? "Refeição · feita"
        : "Refeição"
      : item.tipo === "treino"
        ? `${item.inicio} – ${item.fim} · Treino`
        : "Sem treino hoje";
  return (
    <LinhaAgenda
      hora={item.tipo === "descanso" ? "dia" : item.inicio}
      area={item.tipo === "refeicao" ? "pessoal" : "meta"}
      titulo={
        <Link href={destino} className={s.alvo}>
          <span className={s.texto}>{item.titulo}</span>
        </Link>
      }
      meta={meta}
      passada={passada}
    />
  );
}
