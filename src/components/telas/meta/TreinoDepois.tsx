import { Icone } from "@/components/shell/icones";
import { Vidro } from "@/components/ui/Vidro";
import { formatarKg } from "@/lib/meta/formato";
import {
  faixaDeReps,
  seriesAbertas,
  sugestaoDoExercicio,
  type ExercicioDaFicha,
  type LinhaSerie,
} from "./treino-regras";
import s from "./Treino.module.css";

function Linhas({
  titulo,
  exercicios,
  variantes,
  feito,
  aoEscolher,
}: {
  titulo: string;
  exercicios: ExercicioDaFicha[];
  variantes: Record<string, string | null>;
  feito: boolean;
  aoEscolher: (id: string) => void;
}) {
  return (
    <section className={s.secao}>
      <h2 className={s.secaoTitulo}>{titulo}</h2>
      <Vidro as="ul" className={s.lista}>
        {exercicios.map((e) => {
          const sugestao = sugestaoDoExercicio(e, variantes[e.id]);
          const carga =
            sugestao.tipo === "definir" ? "sem carga" : `${formatarKg(sugestao.cargaKg)} kg`;
          return (
            <li key={e.id}>
              <button type="button" className={s.item} onClick={() => aoEscolher(e.id)}>
                <span className={s.itemNome}>
                  {feito && <Icone nome="check" tamanho={16} strokeWidth={3} />}
                  {e.nome}
                  {feito && <span className="sr-only">, feito</span>}
                </span>
                <span className={s.itemInfo}>
                  {e.series} × {faixaDeReps(e)}
                  {e.por_perna ? " por perna" : ""} · {carga}
                </span>
              </button>
            </li>
          );
        })}
      </Vidro>
    </section>
  );
}

/**
 * Os outros exercícios da ficha. "Depois" começa no que vem após o aberto e dá a volta; os que já
 * estão completos vão para "Feitos". Tocar numa linha abre o exercício.
 */
export function TreinoDepois({
  exercicios,
  atualId,
  linhas,
  variantes,
  aoEscolher,
}: {
  exercicios: readonly ExercicioDaFicha[];
  atualId: string;
  linhas: Record<string, readonly LinhaSerie[]>;
  variantes: Record<string, string | null>;
  aoEscolher: (id: string) => void;
}) {
  const i = exercicios.findIndex((e) => e.id === atualId);
  const emVolta = [...exercicios.slice(i + 1), ...exercicios.slice(0, Math.max(i, 0))];
  const completo = (e: ExercicioDaFicha) => seriesAbertas(linhas[e.id] ?? []) === 0;
  const depois = emVolta.filter((e) => !completo(e));
  const feitos = emVolta.filter(completo);
  return (
    <>
      {depois.length > 0 && (
        <Linhas
          titulo="Depois"
          exercicios={depois}
          variantes={variantes}
          feito={false}
          aoEscolher={aoEscolher}
        />
      )}
      {feitos.length > 0 && (
        <Linhas
          titulo="Feitos"
          exercicios={feitos}
          variantes={variantes}
          feito
          aoEscolher={aoEscolher}
        />
      )}
    </>
  );
}
