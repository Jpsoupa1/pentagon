// O pentágono do dia: cinco eixos (Aulas, Estágio, Meta, Estudos, Provas), cada um de 0 a 1.
// Função pura: recebe o dia já carregado e a hora local em minutos, não lê banco nem relógio.
// As regras estão em docs/specs/implementar-pentagon-glass.md, "Regras do pentágono".

export const EIXOS = [
  { id: "aulas", nome: "Aulas" },
  { id: "estagio", nome: "Estágio" },
  { id: "meta", nome: "Meta" },
  { id: "estudos", nome: "Estudos" },
  { id: "provas", nome: "Provas" },
] as const;

export type EixoId = (typeof EIXOS)[number]["id"];

/** O estágio vai das 7h30 às 12h00 (o app não registra as horas feitas). */
const ESTAGIO_INICIO_MIN = 7 * 60 + 30;
const ESTAGIO_FIM_MIN = 12 * 60;

/** A janela da prova mais próxima, em dias a partir de hoje. */
export const DIAS_DE_PROVA = 14;

export type EntradaPentagono = {
  /** Minutos desde 0h, no fuso do usuário. */
  minutosAgora: number;
  /** 0 = domingo ... 6 = sábado, no fuso do usuário. */
  diaSemana: number;
  /** Aulas de hoje, em minutos desde 0h. */
  aulas: { inicioMin: number; fimMin: number }[];
  /** Hoje é feriado com a área estágio cancelada (`holidays`). */
  feriadoDeEstagio: boolean;
  /** `null` quando o usuário não tem a Meta (sem perfil). */
  meta: {
    refeicoesFeitas: number;
    refeicoesTotal: number;
    aguaMl: number;
    aguaMetaMl: number;
    creatina: boolean;
    treinoDoDia: boolean;
    treinoConcluido: boolean;
  } | null;
  /** Minutos planejados e feitos hoje (sessões e blocos de estudo) e a meta diária. */
  estudos: { planejadoMin: number; feitoMin: number; metaMin: number };
  /** A prova mais próxima dentro de `DIAS_DE_PROVA` dias, com o checklist dela. */
  prova: { titulo: string; dias: number; itens: number; feitos: number } | null;
};

export type Eixo = {
  id: EixoId;
  nome: string;
  ativo: boolean;
  /** De 0 a 1. Eixo inativo vale 0. */
  v: number;
  /** O que contou, em uma frase curta (vai para a folha "Seu dia" e para o aria-label). */
  detalhe: string;
};

export type ResultadoPentagono = {
  eixos: Eixo[];
  /** Média dos eixos ativos vezes 100, arredondada. Nenhum ativo: 0. */
  porcentagem: number;
  semNada: boolean;
  /** A linha de resumo do cartão: uma frase à esquerda, outra à direita (pode ser vazia). */
  resumo: { esquerda: string; direita: string };
};

const entre0e1 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
const fracao = (parte: number, total: number) => (total > 0 ? entre0e1(parte / total) : 0);
const pad = (n: number) => String(n).padStart(2, "0");
/** Minutos do dia como "7h30" (o formato do Pentagon Glass, sem dois-pontos). */
export const horaTexto = (min: number) => `${Math.floor(min / 60)}h${pad(min % 60)}`;
const litros = (ml: number) => String(Math.round(ml / 10) / 100).replace(".", ",");

type Parcial = Pick<Eixo, "ativo" | "v" | "detalhe">;
const inativo = (detalhe: string): Parcial => ({ ativo: false, v: 0, detalhe });
const ativo = (v: number, detalhe: string): Parcial => ({ ativo: true, v: entre0e1(v), detalhe });

function eixoAulas({ aulas, minutosAgora }: EntradaPentagono): Parcial {
  const validas = aulas.filter((a) => a.fimMin > a.inicioMin);
  const total = validas.reduce((soma, a) => soma + (a.fimMin - a.inicioMin), 0);
  if (total === 0) return inativo("Sem aula hoje");
  const passado = validas.reduce(
    (soma, a) => soma + Math.min(a.fimMin - a.inicioMin, Math.max(0, minutosAgora - a.inicioMin)),
    0,
  );
  const v = passado / total;
  const plural = validas.length > 1;
  const primeira = Math.min(...validas.map((a) => a.inicioMin));
  if (v === 0) {
    return ativo(
      0,
      plural
        ? `${validas.length} aulas, a primeira às ${horaTexto(primeira)}`
        : `Aula às ${horaTexto(primeira)}`,
    );
  }
  if (v === 1) return ativo(1, plural ? "Aulas concluídas" : "Aula concluída");
  return ativo(v, "Aula em andamento");
}

function eixoEstagio({ diaSemana, feriadoDeEstagio, minutosAgora }: EntradaPentagono): Parcial {
  if (diaSemana === 0 || diaSemana === 6) return inativo("Sem estágio no fim de semana");
  if (feriadoDeEstagio) return inativo("Sem estágio no feriado");
  const v = fracao(minutosAgora - ESTAGIO_INICIO_MIN, ESTAGIO_FIM_MIN - ESTAGIO_INICIO_MIN);
  if (v === 0) return ativo(0, `Estágio às ${horaTexto(ESTAGIO_INICIO_MIN)}`);
  if (v === 1) return ativo(1, "Estágio concluído");
  return ativo(v, "Estágio em andamento");
}

function eixoMeta({ meta }: EntradaPentagono): Parcial {
  if (!meta) return inativo("Meta não configurada");
  // Sem refeições ativas ou sem meta de água, a parte some da média em vez de valer 0.
  const partes: number[] = [];
  const dizem: string[] = [];
  if (meta.refeicoesTotal > 0) {
    partes.push(fracao(meta.refeicoesFeitas, meta.refeicoesTotal));
    dizem.push(`${meta.refeicoesFeitas} de ${meta.refeicoesTotal} refeições`);
  }
  if (meta.aguaMetaMl > 0) {
    partes.push(fracao(meta.aguaMl, meta.aguaMetaMl));
    dizem.push(`${litros(meta.aguaMl)} de ${litros(meta.aguaMetaMl)} L`);
  }
  partes.push(meta.creatina ? 1 : 0);
  dizem.push(`creatina ${meta.creatina ? "tomada" : "pendente"}`);
  // O treino só entra na média em dia de treino; concluir treino em dia de descanso não conta.
  if (meta.treinoDoDia) {
    partes.push(meta.treinoConcluido ? 1 : 0);
    dizem.push(`treino ${meta.treinoConcluido ? "concluído" : "pendente"}`);
  }
  const detalhe = dizem.join(", ");
  return ativo(partes.reduce((a, b) => a + b, 0) / partes.length, detalhe);
}

function eixoEstudos({ estudos }: EntradaPentagono): Parcial {
  if (estudos.planejadoMin <= 0 && estudos.feitoMin <= 0) return inativo("Nada planejado hoje");
  return ativo(
    fracao(estudos.feitoMin, estudos.metaMin),
    `${Math.round(estudos.feitoMin)} de ${estudos.metaMin} min`,
  );
}

function eixoProvas({ prova }: EntradaPentagono): Parcial {
  if (!prova) return inativo(`Sem prova nos próximos ${DIAS_DE_PROVA} dias`);
  if (prova.itens <= 0) return inativo(`${prova.titulo} sem checklist`);
  const quando = prova.dias <= 0 ? "hoje" : prova.dias === 1 ? "amanhã" : `em ${prova.dias} dias`;
  return ativo(
    fracao(prova.feitos, prova.itens),
    `${prova.titulo} ${quando}, ${prova.feitos} de ${prova.itens} itens`,
  );
}

const CALCULO: Record<EixoId, (e: EntradaPentagono) => Parcial> = {
  aulas: eixoAulas,
  estagio: eixoEstagio,
  meta: eixoMeta,
  estudos: eixoEstudos,
  provas: eixoProvas,
};

export function calcularPentagono(entrada: EntradaPentagono): ResultadoPentagono {
  const eixos: Eixo[] = EIXOS.map(({ id, nome }) => ({ id, nome, ...CALCULO[id](entrada) }));
  const ativos = eixos.filter((e) => e.ativo);
  const semNada = ativos.length === 0;
  const porcentagem = semNada
    ? 0
    : Math.round((ativos.reduce((soma, e) => soma + e.v, 0) / ativos.length) * 100);

  // Esquerda: o estágio (ou as aulas, sem estágio). Direita: as refeições da Meta.
  const esquerda = eixos.find((e) => e.id === "estagio" && e.ativo) ?? eixos[0];
  const resumo = {
    esquerda: semNada ? "Sem nada previsto hoje" : esquerda.ativo ? esquerda.detalhe : "",
    direita: entrada.meta
      ? `${entrada.meta.refeicoesFeitas} de ${entrada.meta.refeicoesTotal} refeições`
      : "",
  };
  return { eixos, porcentagem, semNada, resumo };
}

// ---------------------------------------------------------------- Geometria (seção 5 do pedido)

export const GEOMETRIA = { cx: 150, cy: 145, raio: 100, viewBox: "-40 10 380 260" } as const;

const decimo = (n: number) => Math.round(n * 10) / 10;

/** Ponto do eixo `indice` (0 = Aulas, no topo, em sentido horário, 72° entre eixos) em `v` de 0 a 1. */
export function pontoDoEixo(indice: number, v: number): [number, number] {
  const teta = (indice * 72 * Math.PI) / 180;
  const { cx, cy, raio } = GEOMETRIA;
  return [decimo(cx + raio * v * Math.sin(teta)), decimo(cy - raio * v * Math.cos(teta))];
}

/** Lista de pontos de um polígono, no formato do atributo `points` do SVG. */
export function pontosDoPoligono(valores: readonly number[]): string {
  return valores.map((v, i) => pontoDoEixo(i, v).join(",")).join(" ");
}

/** Os três pentágonos de grade, em 1/3, 2/3 e 1 do raio, do menor para o maior. */
export function pontosDaGrade(): string[] {
  return [1 / 3, 2 / 3, 1].map((v) => pontosDoPoligono(Array(5).fill(v)));
}
