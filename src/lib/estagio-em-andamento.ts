import { calcularPentagono, type EntradaPentagono } from "./pentagono-dia";

// A janela do estágio é a do eixo Estágio do pentágono (`pentagono-dia.ts`, que não a exporta).
const INICIO_MIN = 7 * 60 + 30;
const FIM_MIN = 12 * 60;

type Momento = Pick<EntradaPentagono, "minutosAgora" | "diaSemana" | "feriadoDeEstagio">;

/**
 * "Em andamento" do Estágio: das 7h30 (inclusive) às 12h00 (exclusive), em dia útil sem feriado de
 * estágio. Dia útil e feriado vêm do próprio eixo Estágio, então as duas telas nunca discordam.
 */
export function estagioEmAndamento({ minutosAgora, diaSemana, feriadoDeEstagio }: Momento) {
  const eixo = calcularPentagono({
    minutosAgora,
    diaSemana,
    feriadoDeEstagio,
    aulas: [],
    meta: null,
    estudos: { planejadoMin: 0, feitoMin: 0, metaMin: 0 },
    prova: null,
  }).eixos.find((e) => e.id === "estagio");
  return Boolean(eixo?.ativo) && minutosAgora >= INICIO_MIN && minutosAgora < FIM_MIN;
}
