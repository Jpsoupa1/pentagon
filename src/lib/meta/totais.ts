import type { Macros, PerfilMeta, RefeicaoDoPlano } from "./tipos";

export type TotaisDoDia = Macros & {
  /** Refeições ativas marcadas como feitas. */
  feitas: number;
  /** Refeições ativas do plano. */
  total: number;
};

export type MetaDoDia = Macros & { aguaMl: number; creatinaG: number };

/** Uma casa decimal, sem o ruído de ponto flutuante de somar 94,1 + 27,3. */
const umaCasa = (n: number) => Math.round(n * 10) / 10;

/**
 * Soma das refeições marcadas. `marcadas` traz os ids das refeições feitas no dia; id que não é de
 * uma refeição ativa do plano é ignorado, então um log antigo não infla o total.
 */
export function totaisDoDia(
  refeicoes: readonly RefeicaoDoPlano[],
  marcadas: Iterable<string>,
): TotaisDoDia {
  const feitas = new Set(marcadas);
  const ativas = refeicoes.filter((r) => r.ativo !== false);
  const somadas = ativas.filter((r) => feitas.has(r.id));
  const soma = (campo: keyof Macros) => umaCasa(somadas.reduce((acc, r) => acc + r[campo], 0));
  return {
    kcal: soma("kcal"),
    proteinaG: soma("proteinaG"),
    carboG: soma("carboG"),
    gorduraG: soma("gorduraG"),
    feitas: somadas.length,
    total: ativas.length,
  };
}

/** Meta do dia: o plano mais o ajuste já aplicado (soma de kcal e carboidrato, que pode ser negativa). */
export function metaDoDia(
  perfil: Pick<
    PerfilMeta,
    | "kcalDia"
    | "proteinaG"
    | "carboG"
    | "gorduraG"
    | "aguaMl"
    | "creatinaG"
    | "ajusteKcalAplicado"
    | "ajusteCarboAplicado"
  >,
): MetaDoDia {
  return {
    kcal: perfil.kcalDia + perfil.ajusteKcalAplicado,
    proteinaG: perfil.proteinaG,
    carboG: perfil.carboG + perfil.ajusteCarboAplicado,
    gorduraG: perfil.gorduraG,
    aguaMl: perfil.aguaMl,
    creatinaG: perfil.creatinaG,
  };
}

/** Quanto do anel ou da barra preencher, entre 0 e 1. Meta zero ou inválida não preenche. */
export function fracaoDaMeta(valor: number, meta: number): number {
  if (!(meta > 0) || !(valor > 0)) return 0;
  return Math.min(1, valor / meta);
}
