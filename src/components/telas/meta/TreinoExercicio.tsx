import { useId } from "react";
import { Icone } from "@/components/shell/icones";
import { ControleSegmentado } from "@/components/ui/ControleSegmentado";
import { Celula, ListaAgrupada, RodapeSecao } from "@/components/ui/Lista";
import {
  ehPesado,
  resumoDoExercicio,
  sugestaoDoExercicio,
  textoDaSugestao,
  ultimaVez,
  type ExercicioDaFicha,
  type LinhaSerie,
} from "./treino-regras";
import { TreinoLinhaSerie } from "./TreinoLinhaSerie";
import s from "./Treino.module.css";

/** O exercício aberto: a célula do cabeçalho (variante e sugestão da progressão) e a lista de séries. */
export function TreinoExercicio({
  exercicio,
  posicao,
  total,
  variante,
  linhas,
  bloqueado,
  aoEditar,
  aoFocar,
  aoSair,
  aoAlternar,
  aoEscolherVariante,
  aoAbrirHistorico,
}: {
  exercicio: ExercicioDaFicha;
  posicao: number;
  total: number;
  variante: string | null;
  linhas: readonly LinhaSerie[];
  bloqueado: boolean;
  aoEditar: (numero: number, campo: "carga" | "reps", valor: string) => void;
  aoFocar: () => void;
  aoSair: (numero: number) => void;
  aoAlternar: (numero: number) => void;
  aoEscolherVariante: (variante: string) => void;
  aoAbrirHistorico: () => void;
}) {
  const idTitulo = useId();
  const sugestao = sugestaoDoExercicio(exercicio, variante);
  const anteriores = ultimaVez(exercicio, variante);
  return (
    <div className={s.pilha}>
      <Celula className={s.exercicio} aria-labelledby={idTitulo}>
        <div className={s.exercicioCabeca}>
          <div>
            <span className={s.etapa}>
              {posicao} de {total} · {ehPesado(exercicio) ? "pesado" : "leve"}
            </span>
            <h2 id={idTitulo} className={s.nome}>
              {exercicio.nome}
            </h2>
            <span className={s.detalhe}>{resumoDoExercicio(exercicio)}</span>
          </div>
          <button
            type="button"
            className={s.botaoIcone}
            aria-label="Histórico do exercício"
            onClick={aoAbrirHistorico}
          >
            <Icone nome="historico" tamanho={22} />
          </button>
        </div>

        {exercicio.variantes.length > 0 && variante && (
          <ControleSegmentado
            variante="secundario"
            rotulo="Variante do exercício"
            valor={variante}
            aoMudar={aoEscolherVariante}
            opcoes={exercicio.variantes.map((v) => ({ valor: v, rotulo: v }))}
          />
        )}

        <p className={s.sugestao}>
          <Icone
            nome="seta"
            tamanho={18}
            strokeWidth={2.2}
            style={{ transform: "rotate(-45deg)" }}
          />
          <span>
            {sugestao.tipo === "definir" ? (
              textoDaSugestao(sugestao, exercicio)
            ) : (
              <>
                <b>Sugestão:</b> {textoDaSugestao(sugestao, exercicio)}
              </>
            )}
          </span>
        </p>
      </Celula>

      <ListaAgrupada aria-label="Séries do exercício">
        <li className={s.serieCabeca} aria-hidden>
          <span className={s.linha}>
            <span>#</span>
            <span>Última vez</span>
            <span>Kg</span>
            <span>Reps</span>
            <span />
          </span>
        </li>
        {linhas.map((linha) => (
          <TreinoLinhaSerie
            key={linha.numero}
            linha={linha}
            exercicio={exercicio}
            ultima={anteriores.find((a) => a.numero === linha.numero)}
            bloqueada={bloqueado}
            aoEditar={(campo, valor) => aoEditar(linha.numero, campo, valor)}
            aoFocar={aoFocar}
            aoSair={() => aoSair(linha.numero)}
            aoAlternar={() => aoAlternar(linha.numero)}
          />
        ))}
      </ListaAgrupada>
      {exercicio.por_perna && <RodapeSecao>As repetições são por perna.</RodapeSecao>}
    </div>
  );
}
