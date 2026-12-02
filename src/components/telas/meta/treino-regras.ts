import type { FichaApi, SerieApi } from "@/lib/meta-api";
import { formatarKcal, formatarKg } from "@/lib/meta/formato";
import { sugerirProgressao, type SugestaoProgressao } from "@/lib/meta/progressao";

// Regras da tela de Treino que não precisam de React: validação do que o aluno digita, texto da
// sugestão, linhas iniciais da tabela de séries e o resumo local. Tudo puro, testado ao lado.

export type ExercicioDaFicha = FichaApi["exercicios"][number];

/** O que o servidor aceita (`serieSchema`): carga de 0 a 500 kg e de 1 a 50 repetições. */
const CARGA_MAX_KG = 500;
const REPS_MAX = 50;

/** Uma linha da tabela de séries. `salvo` é o que o servidor (ou a fila) já aceitou. */
export type LinhaSerie = {
  numero: number;
  carga: string;
  reps: string;
  concluida: boolean;
  variante: string | null;
  salvo: { carga: string; reps: string; concluida: boolean } | null;
  /** O aluno mexeu na carga: ela não é mais herdada da série anterior. */
  cargaEditada: boolean;
  enviando: boolean;
  erro: string | null;
};

// ---------------------------------------------------------------- Entrada do aluno

/** "62,5", "62.5" e " 62 " viram número. Vazio, negativo e texto viram null. */
export function lerNumero(texto: string): number | null {
  const limpo = texto.trim().replace(",", ".");
  return /^\d+(\.\d{1,2})?$/.test(limpo) ? Number(limpo) : null;
}

export type SerieValida =
  | { ok: true; cargaKg: number; reps: number }
  | { ok: false; campo: "carga" | "reps"; erro: string };

/** Carga zero vale (abdômen, peso do corpo); repetição precisa de pelo menos 1. */
export function validarSerie(entrada: { carga: string; reps: string }): SerieValida {
  const cargaKg = lerNumero(entrada.carga);
  if (cargaKg === null) {
    return { ok: false, campo: "carga", erro: "Informe a carga em kg (0 para o peso do corpo)." };
  }
  if (cargaKg > CARGA_MAX_KG) {
    return { ok: false, campo: "carga", erro: `A carga vai até ${CARGA_MAX_KG} kg.` };
  }
  const reps = /^\d+$/.test(entrada.reps.trim()) ? Number(entrada.reps.trim()) : null;
  if (reps === null || reps < 1 || reps > REPS_MAX) {
    return { ok: false, campo: "reps", erro: `Informe as repetições, de 1 a ${REPS_MAX}.` };
  }
  return { ok: true, cargaKg, reps };
}

// ---------------------------------------------------------------- Textos do exercício

/** Pesado quando o descanso é longo (a ficha dá 120 s até 8 reps e 60 s acima disso). */
export const ehPesado = (e: Pick<ExercicioDaFicha, "descanso_s">) => e.descanso_s >= 120;

/** "6 a 10", ou só "10" quando a repetição é fixa. */
export const faixaDeReps = (e: Pick<ExercicioDaFicha, "reps_min" | "reps_max">) =>
  e.reps_min === e.reps_max ? String(e.reps_min) : `${e.reps_min} a ${e.reps_max}`;

/** 120 vira "2 min", 90 vira "1 min 30 s", 45 vira "45 s". */
export function textoDoDescanso(segundos: number): string {
  const min = Math.floor(segundos / 60);
  const seg = Math.round(segundos % 60);
  if (min === 0) return `${seg} s`;
  return seg === 0 ? `${min} min` : `${min} min ${seg} s`;
}

/** "4 × 6 a 10 · descanso 2 min"; no afundo "3 × 10 por perna · descanso 1 min". */
export function resumoDoExercicio(e: ExercicioDaFicha): string {
  const reps = `${faixaDeReps(e)}${e.por_perna ? " por perna" : ""}`;
  return `${e.series} × ${reps} · descanso ${textoDoDescanso(e.descanso_s)}`;
}

/** "16:00" vira "16h00". O horário do treino vem sempre do dado. */
export const horaCurta = (hm: string) => hm.replace(":", "h");

/** Volume em kg com ponto de milhar ("3.450"). */
export const formatarVolume = (kg: number) => formatarKcal(Math.round(kg));

// ---------------------------------------------------------------- Variante e sugestão

/** Variante inicial: a já usada hoje, senão a da última sessão, senão a primeira da lista. */
export function varianteInicial(e: ExercicioDaFicha, salvas: readonly SerieApi[]): string | null {
  if (e.variantes.length === 0) return null;
  const deHoje = [...salvas]
    .reverse()
    .find((s) => s.exercicio_id === e.id && s.variante && e.variantes.includes(s.variante));
  const daUltima = e.ultima_sessao?.series.find(
    (s) => s.variante && e.variantes.includes(s.variante),
  );
  return deHoje?.variante ?? daUltima?.variante ?? e.variantes[0];
}

/**
 * Séries da última sessão que servem de comparação. Em exercício com variante (remada sentada ou
 * serrote, passada ou avanço) só vale a série da mesma variante: carga de um não diz nada do outro.
 */
export function ultimaVez(e: ExercicioDaFicha, variante: string | null) {
  const series = e.ultima_sessao?.series ?? [];
  return e.variantes.length === 0 ? series : series.filter((s) => s.variante === variante);
}

export function sugestaoDoExercicio(
  e: ExercicioDaFicha,
  variante: string | null,
): SugestaoProgressao {
  const anteriores = ultimaVez(e, variante);
  return sugerirProgressao({
    seriesPrevistas: e.series,
    repsMin: e.reps_min,
    repsMax: e.reps_max,
    incrementoKg: e.incremento_kg,
    ultimaSessao: anteriores.length
      ? anteriores.map((s) => ({ cargaKg: s.carga_kg, reps: s.reps, concluida: true }))
      : null,
  });
}

/** Frase da faixa de sugestão, sem o "Sugestão:" que a tela põe em negrito. */
export function textoDaSugestao(s: SugestaoProgressao, e: Pick<ExercicioDaFicha, "reps_max">) {
  if (s.tipo === "definir") return "Defina a carga inicial.";
  if (s.tipo === "manter") {
    return `mantenha ${formatarKg(s.cargaKg)} kg e busque ${e.reps_max} reps em todas as séries.`;
  }
  const base = `na última vez você bateu ${e.reps_max} reps em todas as séries. Suba para ${formatarKg(s.cargaKg)} kg.`;
  return s.saltoMaior
    ? `${base} O salto passa de 5%, o menor que o passo da anilha permite.`
    : base;
}

const cargaSugerida = (s: SugestaoProgressao) =>
  s.tipo === "definir" ? "" : formatarKg(s.cargaKg);

// ---------------------------------------------------------------- Linhas da tabela

/** Uma linha por série prevista: as já gravadas hoje voltam como estavam, as outras nascem com a carga sugerida. */
export function linhasIniciais(
  e: ExercicioDaFicha,
  salvas: readonly SerieApi[],
  sugestao: SugestaoProgressao,
  variante: string | null,
): LinhaSerie[] {
  return Array.from({ length: e.series }, (_, i) => {
    const numero = i + 1;
    const gravada = salvas.find((s) => s.exercicio_id === e.id && s.numero === numero);
    if (gravada) {
      const carga = formatarKg(gravada.carga_kg);
      const reps = String(gravada.reps);
      return {
        numero,
        carga,
        reps,
        concluida: gravada.concluida,
        variante: gravada.variante,
        salvo: { carga, reps, concluida: gravada.concluida },
        cargaEditada: true,
        enviando: false,
        erro: null,
      };
    }
    return {
      numero,
      carga: cargaSugerida(sugestao),
      reps: "",
      concluida: false,
      variante,
      salvo: null,
      cargaEditada: false,
      enviando: false,
      erro: null,
    };
  });
}

/** Ao concluir uma série, as seguintes que o aluno ainda não mexeu herdam a carga dela. */
export function herdarCarga(linhas: readonly LinhaSerie[], numero: number, carga: string) {
  return linhas.map((l) =>
    l.numero > numero && !l.concluida && !l.cargaEditada && l.salvo === null ? { ...l, carga } : l,
  );
}

/** Variante e linhas de cada exercício ao abrir a tela, já com o que foi gravado hoje. */
export function estadoInicial(ficha: Pick<FichaApi, "exercicios" | "sessao_aberta">) {
  const salvas = ficha.sessao_aberta?.series ?? [];
  const variantes: Record<string, string | null> = {};
  const linhas: Record<string, LinhaSerie[]> = {};
  for (const e of ficha.exercicios) {
    const variante = varianteInicial(e, salvas);
    variantes[e.id] = variante;
    linhas[e.id] = linhasIniciais(e, salvas, sugestaoDoExercicio(e, variante), variante);
  }
  return { variantes, linhas };
}

/** Troca a variante das séries ainda não feitas e refaz a carga sugerida (a última vez é por variante). */
export function trocarVariante(
  e: ExercicioDaFicha,
  linhas: readonly LinhaSerie[],
  variante: string | null,
): LinhaSerie[] {
  const carga = cargaSugerida(sugestaoDoExercicio(e, variante));
  return linhas.map((l) =>
    l.salvo || l.enviando || l.concluida
      ? l
      : { ...l, variante, ...(l.cargaEditada ? {} : { carga }) },
  );
}

export function seriesAbertas(linhas: readonly LinhaSerie[]) {
  return linhas.filter((l) => !l.concluida).length;
}

/** O exercício aberto ao entrar: o primeiro com série em aberto (ou o primeiro, se tudo está feito). */
export function primeiroEmAberto(
  exercicios: readonly ExercicioDaFicha[],
  linhas: Record<string, readonly LinhaSerie[]>,
): string {
  const alvo = exercicios.find((e) => seriesAbertas(linhas[e.id] ?? []) > 0) ?? exercicios[0];
  return alvo?.id ?? "";
}

// ---------------------------------------------------------------- Resumo para o Concluir

export type ResumoLocal = {
  feitas: number;
  previstas: number;
  volumeKg: number;
  /** Exercícios com série em aberto, na ordem da ficha. */
  abertos: { id: string; nome: string; abertas: number; total: number }[];
};

export function resumoLocal(
  exercicios: readonly ExercicioDaFicha[],
  linhas: Record<string, readonly LinhaSerie[]>,
): ResumoLocal {
  let feitas = 0;
  let previstas = 0;
  let centesimos = 0;
  const abertos: ResumoLocal["abertos"] = [];
  for (const e of exercicios) {
    const doExercicio = linhas[e.id] ?? [];
    previstas += e.series;
    let feitasDele = 0;
    for (const l of doExercicio) {
      const v = l.concluida ? validarSerie(l) : null;
      if (v?.ok) {
        feitasDele += 1;
        centesimos += Math.round(v.cargaKg * 100) * v.reps;
      }
    }
    feitas += feitasDele;
    if (feitasDele < e.series) {
      abertos.push({ id: e.id, nome: e.nome, abertas: e.series - feitasDele, total: e.series });
    }
  }
  return { feitas, previstas, volumeKg: centesimos / 100, abertos };
}

/** Chave de idempotência de uma gravação: a fila reenvia o mesmo corpo, então a série não duplica. */
export function novaChave(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return uuid ?? `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}
