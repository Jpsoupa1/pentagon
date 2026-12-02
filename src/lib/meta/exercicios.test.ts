import { describe, expect, it } from "vitest";
import { normalizarNome, resolverExercicio, type ExercicioNomeado } from "./exercicios";

const ex = (nome: string, ...apelidos: string[]): ExercicioNomeado => ({ nome, apelidos });

// Treino A do plano: "supino" é apelido de dois exercícios.
const treinoA = [
  ex("Supino com halteres", "supino"),
  ex("Remada curvada", "remada"),
  ex("Supino inclinado", "inclinado", "supino"),
  ex("Puxada frente", "puxada", "puxada frontal"),
  ex("Tríceps corda", "tríceps"),
];

const nomes = (r: ReturnType<typeof resolverExercicio>) =>
  r.tipo === "um" ? [r.exercicio.nome] : r.tipo === "varios" ? r.opcoes.map((o) => o.nome) : [];

describe("normalizarNome", () => {
  it("tira acento, pontuação e espaços repetidos", () => {
    expect(normalizarNome("  Tríceps   CORDA! ")).toBe("triceps corda");
    expect(normalizarNome("Remada sentada ou serrote")).toBe("remada sentada ou serrote");
  });
});

describe("resolverExercicio", () => {
  it("nome completo e apelido único acham o exercício, sem acento nem maiúscula", () => {
    expect(nomes(resolverExercicio("Remada curvada", treinoA))).toEqual(["Remada curvada"]);
    expect(nomes(resolverExercicio("REMADA", treinoA))).toEqual(["Remada curvada"]);
    expect(nomes(resolverExercicio("triceps", treinoA))).toEqual(["Tríceps corda"]);
    expect(nomes(resolverExercicio("puxada frontal", treinoA))).toEqual(["Puxada frente"]);
  });

  it("apelido que serve a dois exercícios é ambíguo e devolve as duas opções", () => {
    const r = resolverExercicio("supino", treinoA);
    expect(r.tipo).toBe("varios");
    expect(nomes(r)).toEqual(["Supino com halteres", "Supino inclinado"]);
  });

  it("o nome exato desfaz a ambiguidade", () => {
    expect(nomes(resolverExercicio("supino inclinado", treinoA))).toEqual(["Supino inclinado"]);
    expect(nomes(resolverExercicio("inclinado", treinoA))).toEqual(["Supino inclinado"]);
  });

  it("remada sem apelido combina com as duas remadas e pergunta qual", () => {
    const duas = [ex("Remada curvada"), ex("Remada baixa"), ex("Crossover", "cross")];
    const r = resolverExercicio("remada", duas);
    expect(r.tipo).toBe("varios");
    expect(nomes(r)).toEqual(["Remada curvada", "Remada baixa"]);
    expect(nomes(resolverExercicio("remada baixa", duas))).toEqual(["Remada baixa"]);
  });

  it("palavras do texto dentro do nome acham o exercício", () => {
    const b = [ex("Extensora", "cadeira extensora"), ex("Leg press")];
    expect(nomes(resolverExercicio("cadeira", b))).toEqual(["Extensora"]);
  });

  it("o nome inteiro dentro de um texto maior também acha", () => {
    expect(
      nomes(resolverExercicio("agachamento livre no smith", [ex("Agachamento", "agacha")])),
    ).toEqual(["Agachamento"]);
  });

  it("exercício que não está no treino não é achado", () => {
    expect(resolverExercicio("rosca martelo", treinoA)).toEqual({ tipo: "nenhum" });
    expect(resolverExercicio("   ", treinoA)).toEqual({ tipo: "nenhum" });
    expect(resolverExercicio("supino", [])).toEqual({ tipo: "nenhum" });
  });
});
