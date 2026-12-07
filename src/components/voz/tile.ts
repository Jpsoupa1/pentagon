import type { NomeIcone } from "@/components/shell/icones";
import { areaIds, type AreaId } from "@/lib/dominio";

/** Tipos de ação da Meta que o servidor devolve em `tipo` (T-008). */
export type TipoMeta = "refeicao" | "agua" | "carga" | "peso" | "treino";

export type TileDaAcao = {
  /** `padrao` são as ações antigas (agenda, lembretes...): mantêm o selo de texto. */
  variante: TipoMeta | "padrao";
  /** Ação da Meta: ganha o botão "Ver na Meta". */
  meta: boolean;
  /** Área que dá a cor do tile (o CSS lê por `data-area`; nada de cor inline). */
  area: AreaId;
  icone: NomeIcone;
};

/** Ícone de cada área para as ações que não são da Meta. `null` na ação é o lembrete. */
const ICONE_DA_AREA: Record<AreaId, NomeIcone> = {
  aulas: "aulas",
  provas: "provas",
  estudos: "estudos",
  estagio: "estagio",
  pessoal: "lembretes",
  meta: "meta",
};

const TILES: Record<TipoMeta, Pick<TileDaAcao, "area" | "icone">> = {
  refeicao: { area: "meta", icone: "check" },
  agua: { area: "estagio", icone: "gota" },
  carga: { area: "pessoal", icone: "halter" },
  peso: { area: "meta", icone: "meta" },
  treino: { area: "meta", icone: "meta" },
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
    const doTile = area ?? "pessoal";
    return { variante: "padrao", meta: false, area: doTile, icone: ICONE_DA_AREA[doTile] };
  }
  return { variante: tipo, meta: true, ...TILES[tipo] };
}
