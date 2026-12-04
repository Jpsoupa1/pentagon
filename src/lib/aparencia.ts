// Aparência escolhida em Ajustes (tema e cor de destaque).
// Sem dependências de servidor: o layout raiz e os testes usam o mesmo helper.

import { coresDestaque, temas, type CorDestaque, type Tema } from "./dominio";

export { temas };
export type { Tema };

export const destaques = coresDestaque;
export type Destaque = CorDestaque;

export type Aparencia = { tema: Tema; destaque: Destaque };

export const APARENCIA_PADRAO: Aparencia = { tema: "auto", destaque: "azul" };

/** O --bg de cada tema: é também a cor da barra do sistema (theme-color). */
export const COR_DA_BARRA = { claro: "#F2F2F7", escuro: "#000000" } as const;

/**
 * Cor da barra do sistema para a <meta name="theme-color"> com o `media` dado.
 * No tema automático cada meta segue o aparelho (o media diz qual é); no manual todas seguem o tema.
 */
export function corDaBarra(tema: Tema, media: string | null): string {
  if (tema === "claro") return COR_DA_BARRA.claro;
  if (tema === "escuro") return COR_DA_BARRA.escuro;
  return media?.includes("dark") ? COR_DA_BARRA.escuro : COR_DA_BARRA.claro;
}

const ehTema = (v: unknown): v is Tema => temas.includes(v as Tema);
const ehDestaque = (v: unknown): v is Destaque => destaques.includes(v as Destaque);

/**
 * Lê os campos `tema` e `corDestaque` de qualquer objeto de ajustes.
 * Aceita objeto sem esses campos (versão do banco anterior à migration 0012) e valor desconhecido
 * (inclusive o roxo, que saiu): os dois caem no padrão (auto, azul), então o atributo do <html>
 * nunca recebe lixo.
 */
export function aparenciaDe(ajustes?: Readonly<Record<string, unknown>> | null): Aparencia {
  const { tema, corDestaque } = ajustes ?? {};
  return {
    tema: ehTema(tema) ? tema : APARENCIA_PADRAO.tema,
    destaque: ehDestaque(corDestaque) ? corDestaque : APARENCIA_PADRAO.destaque,
  };
}
