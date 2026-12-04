import { BotaoLink } from "../ui/Botao";
import { BarraProgresso } from "../ui/BarraProgresso";
import { Celula } from "../ui/Lista";
import s from "./ProximaProva.module.css";

/** Destaque da avaliação mais próxima: dias restantes em número grande, revisão pelo checklist e atalho para o detalhe. */
export function ProximaProva({
  id,
  titulo,
  dias,
  quando,
  conteudo,
  revisao,
}: {
  id: string;
  titulo: string;
  /** Dias de calendário até a entrega (negativo = atrasada). */
  dias: number;
  /** Data e hora já formatadas. */
  quando: string;
  /** Primeira linha das anotações, se houver. */
  conteudo?: string;
  /** Itens do checklist de preparação feitos e total. Sem itens, não há barra. */
  revisao: { feitos: number; total: number };
}) {
  const atrasada = dias < 0;
  const numero = Math.abs(dias);
  const legenda = atrasada
    ? numero === 1
      ? "dia de atraso em"
      : "dias de atraso em"
    : dias === 1
      ? "dia para"
      : "dias para";
  return (
    <Celula className={s.destaque} data-area="provas" aria-label="Mais próxima">
      <div className={s.linha}>
        <strong className={s.numero}>{dias === 0 ? "Hoje" : numero}</strong>
        <p className={s.texto}>
          {dias !== 0 && <span className={s.legenda}>{legenda} </span>}
          <span className={s.titulo}>{titulo}</span>
        </p>
      </div>
      <p className={s.quando}>{conteudo ? `${quando} · ${conteudo}` : quando}</p>
      {revisao.total > 0 && (
        <div className={s.revisao}>
          <BarraProgresso valor={revisao.feitos / revisao.total} rotulo="Revisão" />
          <span className={s.quando}>
            Revisão: {revisao.feitos} de {revisao.total} {revisao.total === 1 ? "item" : "itens"}
          </span>
        </div>
      )}
      <BotaoLink href={`/provas?item=${id}`} variante="secundario" className={s.acao}>
        Ver detalhes
      </BotaoLink>
    </Celula>
  );
}
