// Aparência escolhida em Ajustes (tema, cor de destaque, movimento do fundo).
// Sem dependências de servidor: o layout raiz e os testes usam o mesmo helper.

export const temas = ["claro", "escuro", "auto"] as const;
export type Tema = (typeof temas)[number];

export const destaques = ["azul", "verde", "roxo", "laranja"] as const;
export type Destaque = (typeof destaques)[number];

export type Movimento = "on" | "off";

export type Aparencia = { tema: Tema; destaque: Destaque; movimento: Movimento };

export const APARENCIA_PADRAO: Aparencia = { tema: "auto", destaque: "azul", movimento: "on" };

const ehTema = (v: unknown): v is Tema => temas.includes(v as Tema);
const ehDestaque = (v: unknown): v is Destaque => destaques.includes(v as Destaque);

/**
 * Lê os campos `tema`, `corDestaque` e `movimentoFundo` de qualquer objeto de ajustes.
 * Aceita objeto sem esses campos (versão do banco anterior à migration 0012) e valor desconhecido:
 * os dois caem no padrão (auto, azul, on), então o atributo do <html> nunca recebe lixo.
 */
export function aparenciaDe(ajustes?: Readonly<Record<string, unknown>> | null): Aparencia {
  const { tema, corDestaque, movimentoFundo } = ajustes ?? {};
  return {
    tema: ehTema(tema) ? tema : APARENCIA_PADRAO.tema,
    destaque: ehDestaque(corDestaque) ? corDestaque : APARENCIA_PADRAO.destaque,
    movimento: movimentoFundo === false ? "off" : "on",
  };
}
