import type { NomeIcone } from "@/components/shell/icones";

/** Tipos de ação da Meta que o servidor devolve em `tipo` (T-008). */
export type TipoMeta = "refeicao" | "agua" | "carga" | "peso" | "treino";

export type TileDaAcao = {
  /** `padrao` são as ações antigas (agenda, lembretes...): mantêm o selo de texto. */
  variante: TipoMeta | "padrao";
  /** Ação da Meta: ganha o botão "Ver na Meta". */
  meta: boolean;
  /** Cor de fundo do tile (token de área). */
  cor: string;
  icone: NomeIcone | null;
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
type EntradaDoTile = { categoria?: string | null; tipo?: string; ferramenta?: string | null };

export function tileDaAcao(acao: EntradaDoTile): TileDaAcao {
  const tipo = ehTipoMeta(acao.categoria)
    ? acao.categoria
    : ehTipoMeta(acao.tipo)
      ? acao.tipo
      : acao.ferramenta != null && Object.hasOwn(TIPO_POR_FERRAMENTA, acao.ferramenta)
        ? TIPO_POR_FERRAMENTA[acao.ferramenta]
        : null;
  if (!tipo) return { variante: "padrao", meta: false, cor: "var(--muted)", icone: null };
  return { variante: tipo, meta: true, ...TILES[tipo] };
}
