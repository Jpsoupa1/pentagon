import { ehDiaUtil, ROTULO_BLOCO, type BlocoMontado } from "@/lib/plano";
import { paraUtc } from "@/lib/tempo";
import type { Ocorrencia } from "../agenda/recorrencia";

// Regras puras de agendamento de avisos: o que deveria estar agendado e o que muda.

export type AlvoAviso = "evento" | "avaliacao" | "sessao" | "lembrete" | "bloco" | "folga" | "meta";

export type AvisoDesejado = {
  alvoTipo: AlvoAviso;
  alvoId: string;
  ocorrencia: string | null;
  enviarEm: Date;
  titulo: string;
  corpo: string;
  url: string;
};

export type AvisoExistente = {
  id: string;
  alvoTipo: AlvoAviso;
  alvoId: string;
  enviarEm: Date;
  qstashMessageId: string | null;
};

/** Janela que fica agendada no QStash; o cron diário completa o resto. */
export const JANELA_MS = 48 * 60 * 60_000;

export function chaveAviso(a: { alvoTipo: string; alvoId: string; enviarEm: Date }) {
  return `${a.alvoTipo}:${a.alvoId}:${a.enviarEm.getTime()}`;
}

function minutosTexto(min: number) {
  if (min === 0) return "agora";
  if (min < 60) return `em ${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `em ${h} h${m ? ` ${m} min` : ""}`;
}

/** Aviso N minutos antes de cada sessão de estudo ainda não feita que começa dentro da janela. */
export function avisosDeSessoes(
  sessoes: Ocorrencia[],
  minutosAntes: number,
  agora: Date,
  horaLocal: (d: Date) => string,
): AvisoDesejado[] {
  const fim = agora.getTime() + JANELA_MS;
  return sessoes
    .filter((o) => o.origem === "sessao" && !o.feita)
    .map((o) => ({ o, enviarEm: new Date(o.inicio.getTime() - minutosAntes * 60_000) }))
    .filter(({ enviarEm }) => enviarEm.getTime() > agora.getTime() && enviarEm.getTime() <= fim)
    .map(({ o, enviarEm }) => ({
      alvoTipo: "sessao" as const,
      alvoId: o.eventId,
      ocorrencia: o.dataOriginal,
      enviarEm,
      titulo: `Estudo ${minutosTexto(minutosAntes)} · ${horaLocal(o.inicio)}`,
      corpo: o.titulo,
      url: "/estudos",
    }));
}

/**
 * Compara o que está agendado com o que deveria estar (só dentro da janela futura):
 * cria os que faltam e cancela os que não valem mais (horário mudou, sessão feita...).
 */
export function diferencaAvisos(existentes: AvisoExistente[], desejados: AvisoDesejado[]) {
  const desejadosPorChave = new Map(desejados.map((d) => [chaveAviso(d), d]));
  const existentesPorChave = new Map(existentes.map((e) => [chaveAviso(e), e]));
  return {
    criar: desejados.filter((d) => !existentesPorChave.has(chaveAviso(d))),
    cancelar: existentes.filter((e) => !desejadosPorChave.has(chaveAviso(e))),
  };
}

function naJanela(enviarEm: Date, agora: Date) {
  return enviarEm.getTime() > agora.getTime() && enviarEm.getTime() <= agora.getTime() + JANELA_MS;
}

/** Compromissos com "lembrar antes": um aviso por ocorrência. */
export function avisosDeCompromissos(
  ocorrencias: Ocorrencia[],
  lembrarPorEvento: Map<string, number | null>,
  agora: Date,
  horaLocal: (d: Date) => string,
): AvisoDesejado[] {
  const saida: AvisoDesejado[] = [];
  for (const o of ocorrencias) {
    if (o.origem !== "evento" || o.diaInteiro) continue;
    const min = lembrarPorEvento.get(o.eventId);
    if (min === null || min === undefined) continue;
    const enviarEm = new Date(o.inicio.getTime() - min * 60_000);
    if (!naJanela(enviarEm, agora)) continue;
    saida.push({
      alvoTipo: "evento",
      alvoId: o.eventId,
      ocorrencia: o.dataOriginal,
      enviarEm,
      titulo: `${o.titulo} ${minutosTexto(min)} · ${horaLocal(o.inicio)}`,
      corpo: o.local ? `Local: ${o.local}` : "Toque para abrir a agenda.",
      url: "/agenda",
    });
  }
  return saida;
}

export type AvaliacaoParaAviso = {
  id: string;
  titulo: string;
  tipo: string;
  sigla: string | null;
  entregaEm: Date;
  lembrarMin: number | null;
};

const TRES_DIAS_MIN = 3 * 24 * 60;

/**
 * Provas e entregas: na véspera (24 h antes) e horas antes (o "lembrar antes" da avaliação).
 * Com `avisar3Dias` (preferência `notif_provas_3d`), as provas também avisam 3 dias antes.
 */
export function avisosDeAvaliacoes(
  avaliacoes: AvaliacaoParaAviso[],
  agora: Date,
  horaLocal: (d: Date) => string,
  avisar3Dias = false,
): AvisoDesejado[] {
  const saida: AvisoDesejado[] = [];
  for (const a of avaliacoes) {
    const nome = `${a.tipo}${a.sigla ? ` de ${a.sigla}` : ""}`;
    const vespera = new Date(a.entregaEm.getTime() - 24 * 60 * 60_000);
    const momentos = [{ quando: vespera, titulo: `Amanhã: ${nome} às ${horaLocal(a.entregaEm)}` }];
    if (a.lembrarMin && a.lembrarMin !== 24 * 60) {
      momentos.push({
        quando: new Date(a.entregaEm.getTime() - a.lembrarMin * 60_000),
        titulo: `${nome} ${minutosTexto(a.lembrarMin)} · ${horaLocal(a.entregaEm)}`,
      });
    }
    if (avisar3Dias && a.tipo === "Prova" && a.lembrarMin !== TRES_DIAS_MIN) {
      momentos.push({
        quando: new Date(a.entregaEm.getTime() - TRES_DIAS_MIN * 60_000),
        titulo: `Em 3 dias: ${nome} às ${horaLocal(a.entregaEm)}`,
      });
    }
    for (const m of momentos) {
      if (!naJanela(m.quando, agora)) continue;
      saida.push({
        alvoTipo: "avaliacao",
        alvoId: a.id,
        ocorrencia: null,
        enviarEm: m.quando,
        titulo: m.titulo,
        corpo: a.titulo,
        url: `/provas?item=${a.id}`,
      });
    }
  }
  return saida;
}

/** Preferência "silêncio durante a aula": tira os avisos que cairiam com uma aula em andamento. */
export function semAvisosEmAula(
  avisos: AvisoDesejado[],
  aulas: { inicio: Date; fim: Date }[],
): AvisoDesejado[] {
  return avisos.filter(
    (a) => !aulas.some((u) => a.enviarEm.getTime() >= u.inicio.getTime() && a.enviarEm < u.fim),
  );
}

/** Lembretes: aviso na hora marcada. */
export function avisosDeLembretes(
  lembretes: { id: string; texto: string; quando: Date }[],
  agora: Date,
): AvisoDesejado[] {
  return lembretes
    .filter((l) => naJanela(l.quando, agora))
    .map((l) => ({
      alvoTipo: "lembrete" as const,
      alvoId: l.id,
      ocorrencia: null,
      enviarEm: l.quando,
      titulo: "Lembrete",
      corpo: l.texto,
      url: "/lembretes",
    }));
}

/** Título e corpo do aviso de um bloco; o disparo remonta o mesmo texto com o plano de agora. */
export function textoDoAvisoDeBloco(b: Pick<BlocoMontado, "bloco" | "inicio" | "texto">) {
  return { titulo: `Bloco ${ROTULO_BLOCO[b.bloco]} às ${b.inicio}`, corpo: b.texto };
}

/** Título e corpo da pergunta da folga; `manha` é o texto do conteúdo da manhã. */
export const textoDaPerguntaDaFolga = (manha: string) => ({
  titulo: "Hoje tem folga no estágio?",
  corpo: `Toque para responder. Na manhã: ${manha}`,
});

/** Aviso `minutosAntes` do início de Teoria e Projeto ainda não feitos; a manhã não tem aviso. */
export function avisosDeBlocos(
  blocos: BlocoMontado[],
  minutosAntes: number,
  agora: Date,
  fuso: string,
): AvisoDesejado[] {
  return blocos
    .filter((b) => b.bloco !== "manha" && !b.feito)
    .map((b) => ({
      b,
      enviarEm: new Date(paraUtc(b.data, b.inicio, fuso).getTime() - minutosAntes * 60_000),
    }))
    .filter(({ enviarEm }) => naJanela(enviarEm, agora))
    .map(({ b, enviarEm }) => ({
      alvoTipo: "bloco" as const,
      alvoId: `${b.data}:${b.bloco}`,
      ocorrencia: b.data,
      enviarEm,
      ...textoDoAvisoDeBloco(b),
      url: "/",
    }));
}

/**
 * Pergunta da folga de cada dia útil das `datas` ainda sem resposta (inclusive o "Nada", que é 0).
 * `folgas` tem os minutos respondidos por data e `textosDaManha` o conteúdo da manhã de cada data.
 */
export function avisosDaFolga(
  datas: string[],
  folgas: ReadonlyMap<string, number>,
  horario: string,
  textosDaManha: ReadonlyMap<string, string>,
  agora: Date,
  fuso: string,
): AvisoDesejado[] {
  return datas
    .filter((data) => ehDiaUtil(data) && !folgas.has(data))
    .map((data) => ({ data, enviarEm: paraUtc(data, horario, fuso) }))
    .filter(({ enviarEm }) => naJanela(enviarEm, agora))
    .map(({ data, enviarEm }) => ({
      alvoTipo: "folga" as const,
      alvoId: data,
      ocorrencia: data,
      enviarEm,
      ...textoDaPerguntaDaFolga(textosDaManha.get(data) ?? ""),
      url: "/",
    }));
}
