import Link from "next/link";
import { Cartao, Rotulo } from "../ui/Cartao";
import s from "./ProximaProva.module.css";

/** Destaque da avaliação mais próxima: dias restantes em número grande e atalho para o detalhe. */
export function ProximaProva({
  id,
  titulo,
  dias,
  quando,
  tipo,
}: {
  id: string;
  titulo: string;
  /** Dias de calendário até a entrega (negativo = atrasada). */
  dias: number;
  /** Data e hora já formatadas. */
  quando: string;
  tipo: string;
}) {
  const atrasada = dias < 0;
  const numero = Math.abs(dias);
  const legenda = atrasada ? (numero === 1 ? "dia de atraso em" : "dias de atraso em") : "";
  return (
    <Cartao className={s.destaque} data-area="provas" aria-label="Mais próxima">
      <Rotulo className={s.rotulo}>Mais próxima</Rotulo>
      <div className={s.linha}>
        <strong className={`${s.numero} num`}>{dias === 0 ? "Hoje" : numero}</strong>
        <div className={s.texto}>
          {dias !== 0 && (
            <span className={s.legenda}>{legenda || (dias === 1 ? "dia para" : "dias para")}</span>
          )}
          <span className={s.titulo}>{titulo}</span>
        </div>
      </div>
      <p className={s.quando}>
        {tipo} · {quando}
      </p>
      <Link href={`/provas?item=${id}`} className={s.acao}>
        Ver detalhes
      </Link>
    </Cartao>
  );
}
