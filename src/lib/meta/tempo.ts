import { difDias, diaDaSemana, FUSO_PADRAO, hojeLocal, partesLocais } from "../tempo";
import type { DataCivil } from "./tipos";

export { diaDaSemana };

/** Primeiro dia da semana 1 da Meta. */
export const INICIO_DA_META: DataCivil = "2026-12-01";

/** Dia civil do instante no fuso do dono. Troca à 0h de São Paulo, não do aparelho nem de UTC. */
export function diaCivil(instante: Date, fuso = FUSO_PADRAO): DataCivil {
  return hojeLocal(instante, fuso);
}

/**
 * Número da semana da Meta, contando de 7 em 7 dias a partir do início (semana 1 de 01/12 a 07/12).
 * Antes do início devolve 0, para a tela poder dizer que a Meta ainda não começou.
 */
export function semanaDaMeta(data: DataCivil, inicio: DataCivil = INICIO_DA_META): number {
  const dias = difDias(inicio, data);
  return dias < 0 ? 0 : Math.floor(dias / 7) + 1;
}

const DIA_DA_PESAGEM_OFICIAL = 2;
const MEIO_DIA_MIN = 12 * 60;

/** Terça-feira, antes do meio-dia no fuso do dono: o horário da pesagem oficial da semana. */
export function ehTercaDeManha(instante: Date, fuso = FUSO_PADRAO): boolean {
  const p = partesLocais(instante, fuso);
  return p.diaSemana === DIA_DA_PESAGEM_OFICIAL && p.minutos < MEIO_DIA_MIN;
}
