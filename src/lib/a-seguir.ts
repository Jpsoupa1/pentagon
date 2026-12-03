import { AREA_POR_ID } from "./areas";
import type { AreaId } from "./dominio";
import { horaTexto } from "./pentagono-dia";

// "A seguir" da Home: o que está em andamento e o que ainda vai começar no resto do dia.

export type EventoDoDia = {
  chave: string;
  titulo: string;
  area: AreaId;
  /** Minutos desde 0h, no fuso do usuário. */
  inicioMin: number;
  /** Refeição não tem fim. */
  fimMin: number | null;
  diaInteiro: boolean;
  /** Já passou ou já foi feito. */
  encerrado: boolean;
  /** Local, kcal ou a tarefa do dia: o que vem depois do nome da área no subtítulo. */
  detalhe: string | null;
};

export type ItemSeguir = {
  chave: string;
  /** "Agora" ou o horário, como "16h00". */
  hora: string;
  agora: boolean;
  titulo: string;
  subtitulo: string;
  area: AreaId;
};

export function aSeguir(
  eventos: readonly EventoDoDia[],
  minutosAgora: number,
  limite = 5,
): ItemSeguir[] {
  const emAndamento = (e: EventoDoDia) =>
    e.fimMin !== null && e.inicioMin <= minutosAgora && minutosAgora < e.fimMin;
  return eventos
    .filter((e) => !e.diaInteiro && !e.encerrado && (emAndamento(e) || e.inicioMin >= minutosAgora))
    .sort((a, b) => a.inicioMin - b.inicioMin)
    .slice(0, limite)
    .map((e) => {
      const agora = emAndamento(e);
      return {
        chave: e.chave,
        hora: agora ? "Agora" : horaTexto(e.inicioMin),
        agora,
        titulo: e.titulo,
        subtitulo: agora
          ? `até ${horaTexto(e.fimMin!)}`
          : [AREA_POR_ID[e.area].curto, e.detalhe].filter(Boolean).join(" · "),
        area: e.area,
      };
    });
}
