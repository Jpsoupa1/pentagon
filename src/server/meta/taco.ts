// Tabela de alimentos do plano e a conta dos macros. Sem I/O: o seed e os testes usam o mesmo código.
//
// Valores por 100 g (ou 100 ml) da TACO, 4ª edição (Unicamp, 2011). Leite integral e whey não
// têm valor na TACO: usamos o rótulo médio, e a pasta de amendoim usa o amendoim torrado, salgado.
//
// A conta é toda com inteiros (sem ponto flutuante). A refeição soma os itens exatos e arredonda a
// 0,1 só no fim; o total do dia soma as refeições exatas, não as arredondadas.

export type Alimento = {
  nome: string;
  /** Onde o valor foi tirado. */
  fonte: "TACO 4ª ed." | "Rótulo médio";
  /** Os valores valem por 100 g, ou por 100 ml quando `liquido`. */
  liquido?: boolean;
  kcal: number;
  proteinaG: number;
  gorduraG: number;
  carboG: number;
};

const taco = (
  nome: string,
  kcal: number,
  proteinaG: number,
  gorduraG: number,
  carboG: number,
  extra: Partial<Alimento> = {},
): Alimento => ({ nome, fonte: "TACO 4ª ed.", kcal, proteinaG, gorduraG, carboG, ...extra });

export const ALIMENTOS = {
  ovo_cozido: taco("Ovo cozido", 146, 13.3, 9.5, 0.6),
  pao_frances: taco("Pão francês", 300, 8.0, 3.1, 58.6),
  pao_de_forma_integral: taco("Pão de forma integral", 253, 9.4, 3.7, 49.9),
  banana_prata: taco("Banana prata", 98, 1.3, 0.1, 26.0),
  arroz_cozido: taco("Arroz tipo 1 cozido", 128, 2.5, 0.2, 28.1),
  feijao_carioca_cozido: taco("Feijão carioca cozido", 76, 4.8, 0.5, 13.6),
  frango_grelhado: taco("Frango, peito sem pele, grelhado", 159, 32.0, 2.5, 0),
  frango_cozido: taco("Frango, peito, cozido", 163, 31.5, 3.2, 0),
  patinho_grelhado: taco("Patinho grelhado", 219, 35.9, 7.3, 0),
  batata_doce_cozida: taco("Batata doce cozida", 77, 0.6, 0.1, 18.4),
  mandioca_cozida: taco("Mandioca cozida", 125, 0.6, 0.3, 30.1),
  azeite: taco("Azeite de oliva", 884, 0, 100, 0),
  aveia_flocos: taco("Aveia em flocos", 394, 13.9, 8.5, 66.6),
  // A pasta de amendoim usa o amendoim torrado, salgado.
  amendoim_torrado: taco("Amendoim torrado, salgado", 606, 22.5, 54.0, 18.7),
  macarrao_cru: taco("Macarrão cru", 371, 10.0, 1.3, 77.9),
  maca_fuji: taco("Maçã Fuji", 56, 0.3, 0, 15.2),
  iogurte_natural: taco("Iogurte natural", 51, 4.1, 3.0, 1.9),
  tapioca_com_manteiga: taco("Tapioca com manteiga", 348, 0.1, 10.9, 63.6),
  pescada_crua: taco("Pescada, filé, crua", 107, 16.7, 4.0, 0),
  alface_crespa: taco("Alface crespa", 11, 1.3, 0.2, 1.7),
  tomate: taco("Tomate", 15, 1.1, 0.2, 3.1),
  // Rótulo médio (fora da TACO). Whey: 30 g trazem 120 kcal, 24 g de P, 3 g de C e 1,5 g de G.
  leite_integral: taco("Leite integral", 60, 3.1, 3.2, 4.7, {
    fonte: "Rótulo médio",
    liquido: true,
  }),
  whey: taco("Whey protein", 400, 80, 5, 10, { fonte: "Rótulo médio" }),
} satisfies Record<string, Alimento>;

export type ChaveAlimento = keyof typeof ALIMENTOS;

/**
 * Macros exatos, em milésimos: 1 g de proteína vale 1000. É a soma de (valor por 100 g em décimos
 * × gramas), sem arredondar. Só se arredonda ao gravar a refeição (0,1) e ao mostrar (inteiro).
 */
export type MacrosExatos = {
  kcal: number;
  proteinaG: number;
  carboG: number;
  gorduraG: number;
};

/** Macros arredondados a 0,1, em décimos: 777,4 kcal viram 7774. */
export type MacrosEmDecimos = MacrosExatos;

/** Porção usada no plano: `gramas` vale ml para os líquidos. */
export type Porcao = { taco: ChaveAlimento; gramas: number };

/** Macros exatos de uma porção. Só inteiros: sem ponto flutuante. */
export function macrosDaPorcao({ taco: chave, gramas }: Porcao): MacrosExatos {
  const a = ALIMENTOS[chave];
  const exato = (porCem: number) => Math.round(porCem * 10) * gramas;
  return {
    kcal: exato(a.kcal),
    proteinaG: exato(a.proteinaG),
    carboG: exato(a.carboG),
    gorduraG: exato(a.gorduraG),
  };
}

export function somarMacros(lista: MacrosExatos[]): MacrosExatos {
  return lista.reduce(
    (t, m) => ({
      kcal: t.kcal + m.kcal,
      proteinaG: t.proteinaG + m.proteinaG,
      carboG: t.carboG + m.carboG,
      gorduraG: t.gorduraG + m.gorduraG,
    }),
    { kcal: 0, proteinaG: 0, carboG: 0, gorduraG: 0 },
  );
}

export const macrosDasPorcoes = (porcoes: Porcao[]) => somarMacros(porcoes.map(macrosDaPorcao));

/** Arredonda (meio para cima) os macros exatos a 0,1. */
export function paraDecimos(m: MacrosExatos): MacrosEmDecimos {
  const arredondar = (v: number) => Math.floor((v + 50) / 100);
  return {
    kcal: arredondar(m.kcal),
    proteinaG: arredondar(m.proteinaG),
    carboG: arredondar(m.carboG),
    gorduraG: arredondar(m.gorduraG),
  };
}

/** Décimos para o texto do banco (`numeric(6,1)`): 7774 vira "777.4". */
export const decimosParaNumeric = (decimos: number) => (decimos / 10).toFixed(1);

/** Inteiro de exibição (meio para cima): 7774 vira 777. */
export const inteiroDeDecimos = (decimos: number) => Math.floor((decimos + 5) / 10);

/** Macros exatos de uma refeição: a soma das porções, sem arredondar. */
export const macrosDaRefeicao = (r: { itens: Porcao[] }): MacrosExatos =>
  macrosDasPorcoes(r.itens.map((i) => ({ taco: i.taco, gramas: i.gramas })));

/** Macros da refeição no formato do banco (`numeric(6,1)`), prontos para o insert. */
export function macrosParaBanco(r: { itens: Porcao[] }) {
  const m = paraDecimos(macrosDaRefeicao(r));
  return {
    kcal: decimosParaNumeric(m.kcal),
    proteinaG: decimosParaNumeric(m.proteinaG),
    carboG: decimosParaNumeric(m.carboG),
    gorduraG: decimosParaNumeric(m.gorduraG),
  };
}
