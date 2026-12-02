// Qual tom de fundo cada rota usa (pedido, seção 2). Fora da lista vale o fundo base.

export type VarianteFundo = "base" | "meta" | "dieta" | "provas" | "estudos" | "estagio";

const dentro = (caminho: string, base: string) =>
  caminho === base || caminho.startsWith(`${base}/`);

export function varianteDoFundo(caminho: string): VarianteFundo {
  if (dentro(caminho, "/meta/dieta")) return "dieta";
  if (dentro(caminho, "/meta/progresso")) return "base";
  if (dentro(caminho, "/meta")) return "meta"; // Meta Hoje e Treino
  if (dentro(caminho, "/provas")) return "provas";
  if (["/estudos", "/plano", "/trilhas", "/cards"].some((b) => dentro(caminho, b)))
    return "estudos";
  if (dentro(caminho, "/estagio")) return "estagio";
  return "base";
}
