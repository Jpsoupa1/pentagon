import { Icone } from "@/components/shell/icones";
import { CabecalhoSecao, Linha, ListaAgrupada } from "@/components/ui/Lista";
import { formatarKg } from "@/lib/meta/formato";
import {
  faixaDeReps,
  seriesAbertas,
  sugestaoDoExercicio,
  type ExercicioDaFicha,
  type LinhaSerie,
} from "./treino-regras";

function Secao({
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
    <section aria-label={titulo}>
      <CabecalhoSecao titulo={titulo} />
      <ListaAgrupada>
        {exercicios.map((e) => {
          const sugestao = sugestaoDoExercicio(e, variantes[e.id]);
          const carga =
            sugestao.tipo === "definir" ? "sem carga" : `${formatarKg(sugestao.cargaKg)} kg`;
          return (
            <Linha
              key={e.id}
              icone={feito ? <Icone nome="check" tamanho={18} strokeWidth={3} /> : undefined}
              titulo={
                <>
                  {e.nome}
                  {feito && <span className="sr-only">, feito</span>}
                </>
              }
              fim={`${e.series} × ${faixaDeReps(e)}${e.por_perna ? " por perna" : ""} · ${carga}`}
              chevron
              aoClicar={() => aoEscolher(e.id)}
            />
          );
        })}
      </ListaAgrupada>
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
        <Secao
          titulo="Depois"
          exercicios={depois}
          variantes={variantes}
          feito={false}
          aoEscolher={aoEscolher}
        />
      )}
      {feitos.length > 0 && (
        <Secao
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
