import type { AreaId } from "@/lib/dominio";

export type Area = {
  id: AreaId;
  nome: string;
  curto: string;
  cor: string;
  fundo: string;
  texto: string;
};

/** As 5 áreas fixas (lados do pentágono): as que o usuário escolhe ao criar um item.
 * As cores seguem os tokens de src/styles/tokens.css (modo claro); a interface usa os tokens. */
export const AREAS: readonly Area[] = [
  {
    id: "aulas",
    nome: "Aulas",
    curto: "Aulas",
    cor: "#0A84FF",
    fundo: "rgb(10 132 255 / 0.14)",
    texto: "#0A58C0",
  },
  {
    id: "provas",
    nome: "Provas e entregas",
    curto: "Provas",
    cor: "#FF453A",
    fundo: "rgb(255 69 58 / 0.14)",
    texto: "#B0261E",
  },
  {
    id: "estudos",
    nome: "Estudos",
    curto: "Estudos",
    cor: "#BF5AF2",
    fundo: "rgb(191 90 242 / 0.14)",
    texto: "#8E2EC0",
  },
  {
    id: "estagio",
    nome: "Estágio",
    curto: "Estágio",
    cor: "#64D2FF",
    fundo: "rgb(100 210 255 / 0.22)",
    texto: "#0A6FB0",
  },
  {
    id: "pessoal",
    nome: "Pessoal",
    curto: "Pessoal",
    cor: "#FF9F0A",
    fundo: "rgb(255 159 10 / 0.18)",
    texto: "#9A5300",
  },
];

/**
 * A Meta (dieta, treino e peso) é uma área à parte: o treino aparece na Agenda com a cor dela,
 * mas ela não é um lado do pentágono nem uma escolha ao criar item.
 */
export const AREA_META: Area = {
  id: "meta",
  nome: "Meta",
  curto: "Meta",
  cor: "#30D158",
  fundo: "#E3F7E9",
  texto: "#1E7A3A",
};

/** Todas as áreas que existem no banco: as 5 do pentágono mais a Meta. Fonte do seed de áreas. */
export const TODAS_AS_AREAS: readonly Area[] = [...AREAS, AREA_META];

export const AREA_POR_ID = Object.fromEntries(TODAS_AS_AREAS.map((a) => [a.id, a])) as Record<
  AreaId,
  Area
>;

export function isAreaId(valor: string): valor is AreaId {
  return valor in AREA_POR_ID;
}
