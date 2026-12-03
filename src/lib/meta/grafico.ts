import { addDias, difDias, MESES } from "../tempo";
import { formatarData, formatarKg } from "./formato";
import { dataEstimada, ritmoRecente, type MetaAtiva } from "./peso";
import type { DataCivil, PerfilMeta, Pesagem } from "./tipos";

// Geometria do gráfico de peso da tela Progresso: só contas, sem I/O. O componente desenha o que
// sai daqui num SVG de 320 x 200, como no mockup (metas tracejadas, trajetória pontilhada, pontos).

export const GRAFICO = {
  largura: 320,
  altura: 200,
  /** Caixa onde os pontos ficam: x de 12 a 266 e y de 20 (topo, meta 2) a 148 (base). À direita sobra a coluna dos rótulos das metas. */
  esquerda: 12,
  direita: 266,
  topo: 20,
  base: 148,
  /** Linha dos rótulos dos meses. */
  rotuloMes: 190,
} as const;

type PerfilDoGrafico = Pick<
  PerfilMeta,
  "pesoInicialKg" | "dataInicial" | "meta1Kg" | "meta1Data" | "meta2Kg" | "ritmo2Min" | "ritmo2Max"
>;

export type PontoDoGrafico = {
  id: string;
  data: DataCivil;
  pesoKg: number;
  oficial: boolean;
  x: number;
  y: number;
};

export type GeometriaDoGrafico = {
  /** Da mais antiga para a mais nova. */
  pontos: PontoDoGrafico[];
  metas: { qual: 1 | 2; kg: number; y: number }[];
  /** Linha de referência de baixo, no menor quilo inteiro do gráfico. */
  base: { kg: number; y: number };
  /** Rótulos do eixo X: um por mês (visão "meses") ou um a cada duas semanas (visão "semanas"). */
  eixo: { rotulo: string; x: number }[];
  /** Trajetória planejada: do peso inicial à Meta 1 e daí, no ritmo da Meta 2, até o fim do gráfico. */
  planejada: string;
};

const arredondar = (n: number) => Math.round(n * 10) / 10;

/** Visão do gráfico: o período todo, com o eixo em meses, ou as últimas semanas, com o eixo em semanas. */
export type VisaoDoGrafico = "meses" | "semanas";

/** Quantas semanas para trás (e quantos dias para a frente) a visão "semanas" mostra. */
const SEMANAS_VISIVEIS = 12;
const DIAS_A_FRENTE = 14;

export function geometriaDoGrafico(
  pesagens: readonly Pesagem[],
  perfil: PerfilDoGrafico,
  hoje: DataCivil,
  visao: VisaoDoGrafico = "meses",
): GeometriaDoGrafico {
  const todas = [...pesagens].sort(
    (a, b) => a.data.localeCompare(b.data) || Number(b.oficial) - Number(a.oficial),
  );
  const semanas = visao === "semanas";
  const janela = addDias(hoje, -(SEMANAS_VISIVEIS * 7 - 1));
  // Na visão de semanas só entram as pesagens da janela, e a escala vertical acompanha elas.
  const ordenadas = semanas ? todas.filter((p) => p.data >= janela) : todas;
  const pesos = semanas
    ? ordenadas.map((p) => p.pesoKg)
    : [perfil.pesoInicialKg, ...ordenadas.map((p) => p.pesoKg)];
  if (pesos.length === 0) pesos.push(perfil.pesoInicialKg);
  const kgMin = Math.floor(Math.min(...pesos));
  const kgMax = Math.max(perfil.meta2Kg, Math.ceil(Math.max(...pesos)) + 1);

  const inicio = semanas
    ? janela
    : ([perfil.dataInicial, ordenadas[0]?.data].filter(Boolean).sort()[0] as DataCivil);
  const fim = semanas
    ? addDias(hoje, DIAS_A_FRENTE)
    : ([addDias(perfil.meta1Data, 14), addDias(ordenadas.at(-1)?.data ?? inicio, 7), hoje]
        .sort()
        .at(-1) as DataCivil);
  const dias = Math.max(1, difDias(inicio, fim));

  const x = (data: DataCivil) =>
    arredondar(
      GRAFICO.esquerda + (difDias(inicio, data) / dias) * (GRAFICO.direita - GRAFICO.esquerda),
    );
  const y = (kg: number) =>
    arredondar(GRAFICO.base - ((kg - kgMin) / (kgMax - kgMin)) * (GRAFICO.base - GRAFICO.topo));

  const pontos = ordenadas.map((p, i) => ({
    id: p.id ?? `p${i}`,
    data: p.data,
    pesoKg: p.pesoKg,
    oficial: p.oficial,
    x: x(p.data),
    y: y(p.pesoKg),
  }));

  // Depois da Meta 1 a trajetória segue o ritmo planejado da Meta 2 (média da faixa), sem passar dela.
  const kgPorDia = (perfil.ritmo2Min + perfil.ritmo2Max) / 2 / 7;
  const kgNoFim = Math.min(
    perfil.meta2Kg,
    perfil.meta1Kg + kgPorDia * Math.max(0, difDias(perfil.meta1Data, fim)),
  );
  const planejada = [
    `M${x(perfil.dataInicial)} ${y(perfil.pesoInicialKg)}`,
    `L${x(perfil.meta1Data)} ${y(perfil.meta1Kg)}`,
    `L${GRAFICO.direita} ${y(kgNoFim)}`,
  ].join(" ");

  const rotulo = (data: DataCivil) => MESES[Number(data.slice(5, 7)) - 1].slice(0, 3);
  const eixo: GeometriaDoGrafico["eixo"] = [];
  if (semanas) {
    // Um rótulo a cada duas semanas, contando do fim: "2 dez", "16 dez".
    for (let d = fim; d >= inicio; d = addDias(d, -14)) {
      eixo.unshift({ rotulo: `${Number(d.slice(8, 10))} ${rotulo(d)}`, x: x(d) });
    }
  } else {
    // Rótulo no dia 1 de cada mês dentro do período; o mês do início entra se o próximo ficar longe.
    for (let d = inicio.slice(0, 8) + "01"; d <= fim; d = proximoMes(d)) {
      if (d >= inicio) eixo.push({ rotulo: rotulo(d), x: x(d) });
    }
    if (!eixo.length || eixo[0].x - GRAFICO.esquerda > 30) {
      eixo.unshift({ rotulo: rotulo(inicio), x: GRAFICO.esquerda });
    }
  }

  return {
    pontos,
    metas: [
      { qual: 2, kg: perfil.meta2Kg, y: y(perfil.meta2Kg) },
      { qual: 1, kg: perfil.meta1Kg, y: y(perfil.meta1Kg) },
    ],
    base: { kg: kgMin, y: y(kgMin) },
    eixo,
    planejada,
  };
}

/** Primeiro dia do mês seguinte a uma data `AAAA-MM-01`. */
function proximoMes(primeiro: DataCivil): DataCivil {
  return addDias(primeiro.slice(0, 8) + "28", 4).slice(0, 8) + "01";
}

/** Frase para o leitor de tela e para quem prefere texto ao gráfico. */
export function descricaoDoGrafico(
  pesagens: readonly Pesagem[],
  perfil: Pick<PerfilMeta, "meta1Kg" | "meta1Data" | "meta2Kg">,
): string {
  const ultima = [...pesagens].sort((a, b) => a.data.localeCompare(b.data)).at(-1);
  const metas = `Metas: ${formatarKg(perfil.meta1Kg)} kg até ${formatarData(perfil.meta1Data, true)} e ${formatarKg(perfil.meta2Kg)} kg depois.`;
  if (!ultima) return `Nenhuma pesagem ainda. ${metas}`;
  const n = pesagens.length;
  return `${n} ${n === 1 ? "pesagem" : "pesagens"}. Última: ${formatarKg(ultima.pesoKg)} kg em ${formatarData(ultima.data, true)}. ${metas}`;
}

/**
 * Texto da tendência abaixo do gráfico: ritmo real entre as últimas oficiais e a data estimada para
 * a meta ativa. Sem duas oficiais não há ritmo, e a frase diz isso.
 */
export function textoDaTendencia(entrada: {
  pesagens: readonly Pesagem[];
  pesoAtual: number | null;
  metaAtiva: Pick<MetaAtiva, "meta" | "alvoKg">;
  hoje: DataCivil;
}): string {
  const { pesagens, pesoAtual, metaAtiva, hoje } = entrada;
  const ritmo = ritmoRecente(pesagens);
  if (ritmo === null) {
    return "Sem ritmo ainda: faltam duas pesagens oficiais para calcular a tendência.";
  }
  const alvo = `${formatarKg(metaAtiva.alvoKg)} kg`;
  const intensidade = formatarKg(Math.abs(ritmo));
  const sentido = ritmo < 0 ? "Perdendo" : ritmo > 0 ? "Ganhando" : "Peso estável";
  const frase =
    ritmo === 0
      ? "Peso estável nas últimas pesagens oficiais."
      : `${sentido} ${intensidade} kg por semana nas últimas pesagens oficiais.`;
  if (pesoAtual === null) return frase;
  const estimativa = dataEstimada(pesoAtual, metaAtiva.alvoKg, ritmo, hoje);
  if (!estimativa) return `${frase} Neste ritmo não dá para estimar a data dos ${alvo}.`;
  if (estimativa.dias === 0) return `${frase} Você já está nos ${alvo} da Meta ${metaAtiva.meta}.`;
  return `${frase} Neste ritmo, os ${alvo} chegam em ${formatarData(estimativa.data, true)}.`;
}
