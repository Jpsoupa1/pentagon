import type { NomeIcone } from "@/components/shell/icones";
import { areaIds, type AreaId } from "@/lib/dominio";

/** Tipos de ação da Meta que o servidor devolve em `tipo` (T-008). */
export type TipoMeta = "refeicao" | "agua" | "carga" | "peso" | "treino";

export type TileDaAcao = {
  /** `padrao` são as ações antigas (agenda, lembretes...): mantêm o selo de texto. */
  variante: TipoMeta | "padrao";
  /** Ação da Meta: ganha o botão "Ver na Meta". */
  meta: boolean;
  /** Cor de fundo do tile (token de área). */
  cor: string;
  icone: NomeIcone;
};

/** Ícone e cor (token) de cada área para as ações que não são da Meta. `null` na ação é o lembrete. */
const TILES_POR_AREA: Record<AreaId, Pick<TileDaAcao, "cor" | "icone">> = {
  aulas: { cor: "var(--aulas)", icone: "aulas" },
  provas: { cor: "var(--provas)", icone: "provas" },
  estudos: { cor: "var(--estudos)", icone: "estudos" },
  estagio: { cor: "var(--estagio)", icone: "estagio" },
  pessoal: { cor: "var(--lembretes)", icone: "lembretes" },
  meta: { cor: "var(--meta)", icone: "meta" },
};

const TILES: Record<TipoMeta, Omit<TileDaAcao, "variante" | "meta">> = {
  refeicao: { cor: "var(--meta)", icone: "check" },
  agua: { cor: "var(--estagio)", icone: "gota" },
  carga: { cor: "var(--lembretes)", icone: "halter" },
  peso: { cor: "var(--meta)", icone: "meta" },
  treino: { cor: "var(--meta)", icone: "meta" },
};

/** Sem `categoria` nem `tipo` da Meta, deriva pelo nome da ferramenta. */
const TIPO_POR_FERRAMENTA: Record<string, TipoMeta> = {
  marcar_refeicao: "refeicao",
  adicionar_agua: "agua",
  registrar_carga: "carga",
  registrar_peso: "peso",
  marcar_treino: "treino",
};

const ehTipoMeta = (v: unknown): v is TipoMeta => typeof v === "string" && Object.hasOwn(TILES, v);

/** Campos de `AcaoVisivel` que decidem o tile. Prioridade: `categoria`, depois `tipo`, depois `ferramenta`. */
type EntradaDoTile = {
  categoria?: string | null;
  tipo?: string;
  ferramenta?: string | null;
  areaId?: string | null;
};

const areaId = (v: unknown): AreaId | null =>
  typeof v === "string" && (areaIds as readonly string[]).includes(v) ? (v as AreaId) : null;

/** Toda ação ganha tile: a da Meta pelo tipo, as outras pela cor da área (sem área, o lembrete). */
export function tileDaAcao(acao: EntradaDoTile): TileDaAcao {
  const tipo = ehTipoMeta(acao.categoria)
    ? acao.categoria
    : ehTipoMeta(acao.tipo)
      ? acao.tipo
      : acao.ferramenta != null && Object.hasOwn(TIPO_POR_FERRAMENTA, acao.ferramenta)
        ? TIPO_POR_FERRAMENTA[acao.ferramenta]
        : null;
  if (!tipo) {
    const area = areaId(acao.areaId);
    return { variante: "padrao", meta: false, ...TILES_POR_AREA[area ?? "pessoal"] };
  }
  return { variante: tipo, meta: true, ...TILES[tipo] };
}
