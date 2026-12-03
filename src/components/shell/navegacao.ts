import type { AreaId } from "@/lib/dominio";
import type { NomeIcone } from "./icones";

/** Áreas com cor própria no visual. "meta" ainda não está em AreaId (entra com a migration da Meta). */
export type AreaVisual = AreaId | "meta";

export type ItemNav = {
  href: string;
  rotulo: string;
  curto: string;
  icone: NomeIcone;
  area?: AreaVisual;
  contador?: keyof Contadores;
  /** Só aparece para quem recebe o conteúdo pessoal (OWNER_EMAILS). */
  soDono?: boolean;
  /** Só aparece com `podeMeta` (dono com OWNER_EMAILS definido): a mesma regra do servidor da Meta. */
  soMeta?: boolean;
  /** Some para quem recebe o conteúdo pessoal: o Plano ocupa o lugar da entrada. */
  somePraDono?: boolean;
  /** A rota ainda não existe: o link não faz prefetch (evita 404 no console). Remover quando ela entrar. */
  emBreve?: boolean;
};

export type Contadores = { aulas: number; provas: number; estudos: number; lembretes: number };

export const MENU: ItemNav[] = [
  { href: "/", rotulo: "Hoje", curto: "Hoje", icone: "hoje" },
  { href: "/agenda", rotulo: "Agenda", curto: "Agenda", icone: "agenda" },
  {
    href: "/aulas",
    rotulo: "Aulas",
    curto: "Aulas",
    icone: "aulas",
    area: "aulas",
    contador: "aulas",
  },
  {
    href: "/provas",
    rotulo: "Provas e entregas",
    curto: "Provas",
    icone: "provas",
    area: "provas",
    contador: "provas",
  },
  {
    href: "/estudos",
    rotulo: "Estudos",
    curto: "Estudos",
    icone: "estudos",
    area: "estudos",
    contador: "estudos",
    somePraDono: true,
  },
  {
    href: "/trilhas",
    rotulo: "Trilhas",
    curto: "Trilhas",
    icone: "trilhas",
    area: "estudos",
    somePraDono: true,
  },
  { href: "/plano", rotulo: "Plano", curto: "Plano", icone: "plano", soDono: true },
  { href: "/cards", rotulo: "Cards", curto: "Cards", icone: "cards", area: "estudos" },
  { href: "/estagio", rotulo: "Estágio", curto: "Estágio", icone: "estagio", area: "estagio" },
  {
    href: "/meta",
    rotulo: "Meta",
    curto: "Meta",
    icone: "halter",
    area: "meta",
    soMeta: true,
  },
  {
    href: "/lembretes",
    rotulo: "Lembretes",
    curto: "Lembretes",
    icone: "lembretes",
    contador: "lembretes",
  },
];

export const SECUNDARIO: ItemNav[] = [
  { href: "/voz", rotulo: "Assistente", curto: "Assistente", icone: "microfone" },
  { href: "/areas", rotulo: "Áreas", curto: "Áreas", icone: "areas" },
  { href: "/ajustes", rotulo: "Ajustes", curto: "Ajustes", icone: "ajustes" },
];

/** O menu que a pessoa enxerga: dono troca Estudos e Trilhas pelo Plano; os demais mantêm o menu atual. */
export const menuDe = (dono: boolean, podeMeta = dono) =>
  [...MENU, ...SECUNDARIO].filter(
    (i) => (dono ? !i.somePraDono : !i.soDono) && (!i.soMeta || podeMeta),
  );

/** Destino do microfone: a tela cheia do assistente. Fica fora das listas de links. */
export const HREF_ASSISTENTE = "/voz";

/** Os destinos fixos da pílula do celular: Hoje, Agenda, Meta e o de estudo (Plano para o dono). */
export function destinosDaPilula(dono: boolean, podeMeta = dono): ItemNav[] {
  const menu = menuDe(dono, podeMeta);
  return ["/", "/agenda", "/meta", dono ? "/plano" : "/estudos"]
    .map((href) => menu.find((i) => i.href === href))
    .filter((i): i is ItemNav => Boolean(i));
}

/** O que a pílula deixa para o "Mais": todo o resto do menu, menos o assistente (que é o microfone). */
export function restoDoMenu(dono: boolean, podeMeta = dono): ItemNav[] {
  const fixos = new Set(destinosDaPilula(dono, podeMeta).map((i) => i.href));
  return menuDe(dono, podeMeta).filter((i) => !fixos.has(i.href) && i.href !== HREF_ASSISTENTE);
}

/** Itens da barra lateral: o menu inteiro, com o assistente no botão do rodapé. */
export const itensDaLateral = (dono: boolean, podeMeta = dono): ItemNav[] =>
  menuDe(dono, podeMeta).filter((i) => i.href !== HREF_ASSISTENTE);

export function ativo(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
