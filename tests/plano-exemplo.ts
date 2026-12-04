/**
 * PLANO DE EXEMPLO, INVENTADO. Não é o plano de ninguém: serve só para testes e e2e importarem
 * pela mesma rota que o dono usa. Os valores (peso, metas, refeições, fichas) são fictícios de
 * propósito. O plano real mora fora do repositório e entra pela tela "Importar plano".
 */

/** O formato do arquivo de importação, com tipos largos: os testes mexem nos campos para forçar erros. */
export type PlanoDeEntrada = {
  versao: number;
  perfil: {
    alturaCm: number;
    pesoInicialKg: string | number;
    dataInicial: string;
    meta1Kg: string | number;
    meta1Data: string;
    meta2Kg: string | number;
    ritmo2Min: string | number;
    ritmo2Max: string | number;
    kcalDia: number;
    proteinaG: number;
    carboG: number;
    gorduraG: number;
    aguaMl: number;
    creatinaG: number;
  };
  horario_treino: { inicio: string; fim: string };
  refeicoes: {
    chave: string;
    ordem: number;
    nome: string;
    horario: string;
    itens: {
      alimento: string;
      taco: string;
      quantidade: number;
      unidade: string;
      gramas: number;
    }[];
    substituicoes: string[];
  }[];
  treinos: {
    letra: string;
    nome: string;
    diaSemana: number;
    exercicios: {
      nome: string;
      series: number;
      repsMin: number;
      repsMax: number;
      porPerna?: boolean;
      incrementoKg?: number;
      apelidos?: string[];
      variantes?: string[];
    }[];
  }[];
};

export const PLANO_EXEMPLO: PlanoDeEntrada = {
  versao: 1,
  perfil: {
    alturaCm: 172,
    pesoInicialKg: "64.50",
    dataInicial: "2026-11-23",
    meta1Kg: "68.00",
    meta1Data: "2027-01-31",
    meta2Kg: "72.00",
    ritmo2Min: "0.20",
    ritmo2Max: "0.35",
    kcalDia: 2243,
    proteinaG: 158,
    carboG: 278,
    gorduraG: 55,
    aguaMl: 2800,
    creatinaG: 3,
  },
  horario_treino: { inicio: "18:00", fim: "19:15" },
  refeicoes: [
    {
      chave: "cafe_da_manha",
      ordem: 1,
      nome: "Café da manhã",
      horario: "07:30",
      itens: [
        {
          alimento: "Ovo cozido",
          taco: "ovo_cozido",
          quantidade: 2,
          unidade: "unidade",
          gramas: 100,
        },
        {
          alimento: "Pão de forma integral",
          taco: "pao_de_forma_integral",
          quantidade: 3,
          unidade: "fatia",
          gramas: 75,
        },
        {
          alimento: "Banana",
          taco: "banana_prata",
          quantidade: 1,
          unidade: "unidade",
          gramas: 100,
        },
        {
          alimento: "Leite integral",
          taco: "leite_integral",
          quantidade: 200,
          unidade: "ml",
          gramas: 200,
        },
      ],
      substituicoes: ["Pão: 60 g de tapioca", "Ovos: 80 g de frango desfiado"],
    },
    {
      chave: "almoco",
      ordem: 2,
      nome: "Almoço",
      horario: "12:00",
      itens: [
        {
          alimento: "Arroz cozido",
          taco: "arroz_cozido",
          quantidade: 200,
          unidade: "g",
          gramas: 200,
        },
        {
          alimento: "Feijão carioca cozido",
          taco: "feijao_carioca_cozido",
          quantidade: 120,
          unidade: "g",
          gramas: 120,
        },
        {
          alimento: "Patinho grelhado",
          taco: "patinho_grelhado",
          quantidade: 150,
          unidade: "g",
          gramas: 150,
        },
        {
          alimento: "Mandioca cozida",
          taco: "mandioca_cozida",
          quantidade: 80,
          unidade: "g",
          gramas: 80,
        },
        { alimento: "Tomate", taco: "tomate", quantidade: 60, unidade: "g", gramas: 60 },
        { alimento: "Azeite", taco: "azeite", quantidade: 1, unidade: "colher", gramas: 6 },
      ],
      substituicoes: ["Patinho: filé de peixe", "Mandioca: batata doce"],
    },
    {
      chave: "lanche",
      ordem: 3,
      nome: "Lanche da tarde",
      horario: "16:30",
      itens: [
        {
          alimento: "Iogurte natural",
          taco: "iogurte_natural",
          quantidade: 170,
          unidade: "g",
          gramas: 170,
        },
        {
          alimento: "Aveia em flocos",
          taco: "aveia_flocos",
          quantidade: 30,
          unidade: "g",
          gramas: 30,
        },
        { alimento: "Maçã", taco: "maca_fuji", quantidade: 1, unidade: "unidade", gramas: 130 },
      ],
      substituicoes: ["Iogurte: 200 ml de leite"],
    },
    {
      chave: "jantar",
      ordem: 4,
      nome: "Jantar",
      horario: "20:00",
      itens: [
        {
          alimento: "Macarrão cru",
          taco: "macarrao_cru",
          quantidade: 80,
          unidade: "g",
          gramas: 80,
        },
        {
          alimento: "Frango cozido",
          taco: "frango_cozido",
          quantidade: 140,
          unidade: "g",
          gramas: 140,
        },
        { alimento: "Alface", taco: "alface_crespa", quantidade: 40, unidade: "g", gramas: 40 },
        { alimento: "Azeite", taco: "azeite", quantidade: 1, unidade: "colher", gramas: 5 },
      ],
      substituicoes: ["Macarrão: 150 g de arroz cozido"],
    },
  ],
  treinos: [
    {
      letra: "A",
      nome: "Empurrar",
      diaSemana: 1,
      exercicios: [
        { nome: "Supino reto", series: 3, repsMin: 8, repsMax: 12, apelidos: ["supino"] },
        {
          nome: "Desenvolvimento com halteres",
          series: 3,
          repsMin: 10,
          repsMax: 12,
          incrementoKg: 2,
          apelidos: ["desenvolvimento", "ombro"],
        },
        {
          nome: "Supino inclinado",
          series: 3,
          repsMin: 10,
          repsMax: 12,
          apelidos: ["inclinado", "supino"],
        },
        {
          nome: "Tríceps pulley",
          series: 3,
          repsMin: 12,
          repsMax: 15,
          incrementoKg: 1.25,
          apelidos: ["triceps"],
        },
      ],
    },
    {
      letra: "B",
      nome: "Pernas",
      diaSemana: 2,
      exercicios: [
        {
          nome: "Agachamento livre",
          series: 4,
          repsMin: 5,
          repsMax: 8,
          apelidos: ["agachamento", "agacha"],
        },
        { nome: "Leg press", series: 3, repsMin: 12, repsMax: 15 },
        { nome: "Cadeira flexora", series: 3, repsMin: 12, repsMax: 12, apelidos: ["flexora"] },
        {
          nome: "Passada ou avanço",
          series: 3,
          repsMin: 10,
          repsMax: 12,
          porPerna: true,
          variantes: ["Passada", "Avanço"],
          apelidos: ["passada", "avanço"],
        },
        {
          nome: "Panturrilha sentado",
          series: 4,
          repsMin: 15,
          repsMax: 20,
          apelidos: ["panturrilha"],
        },
      ],
    },
    {
      letra: "C",
      nome: "Puxar",
      diaSemana: 5,
      exercicios: [
        {
          nome: "Remada sentada ou serrote",
          series: 4,
          repsMin: 8,
          repsMax: 10,
          variantes: ["Remada sentada", "Serrote"],
          apelidos: ["remada", "serrote"],
        },
        { nome: "Puxada aberta", series: 4, repsMin: 8, repsMax: 10, apelidos: ["puxada"] },
        {
          nome: "Rosca alternada",
          series: 3,
          repsMin: 12,
          repsMax: 12,
          incrementoKg: 1,
          apelidos: ["rosca"],
        },
        { nome: "Face pull", series: 3, repsMin: 15, repsMax: 15, incrementoKg: 1.25 },
      ],
    },
  ],
};

/** Uma cópia profunda, para o teste alterar um campo sem mexer no exemplo dos outros. */
export const copiaDoPlanoExemplo = () => structuredClone(PLANO_EXEMPLO);
