import { describe, expect, it, vi } from "vitest";
import { criarSom, type ContextoDeSom } from "./treino-som";

function contextoFalso() {
  const oscilador: { frequencia: number[]; iniciados: number[]; parados: number[] } = {
    frequencia: [],
    iniciados: [],
    parados: [],
  };
  const destino = { destino: true };
  const ligados: unknown[] = [];
  const parametro = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  const contexto: ContextoDeSom = {
    currentTime: 10,
    destination: destino,
    resume: vi.fn(async () => {}),
    createOscillator: () => {
      const frequency = parametro();
      return {
        type: "",
        frequency,
        connect: (alvo) => ligados.push(alvo),
        start: (em) => oscilador.iniciados.push(em),
        stop: (em) => oscilador.parados.push(em),
      };
    },
    createGain: () => ({ gain: parametro(), connect: (alvo) => ligados.push(alvo) }),
  };
  return { contexto, oscilador, ligados, destino };
}

describe("criarSom", () => {
  it("toca dois bipes curtos a partir do relógio do contexto", () => {
    const { contexto, oscilador, ligados, destino } = contextoFalso();
    criarSom(() => contexto).tocar();
    expect(oscilador.iniciados).toEqual([10, 10.22]);
    expect(
      oscilador.parados.every(
        (p, i) => p > oscilador.iniciados[i] && p - oscilador.iniciados[i] < 0.3,
      ),
    ).toBe(true);
    expect(ligados).toContain(destino);
  });

  it("preparar libera o contexto no toque do aluno e tocar reaproveita o mesmo", () => {
    const { contexto } = contextoFalso();
    const fabrica = vi.fn(() => contexto);
    const som = criarSom(fabrica);
    som.preparar();
    som.tocar();
    expect(fabrica).toHaveBeenCalledTimes(1);
    expect(contexto.resume).toHaveBeenCalled();
  });

  it("sem suporte a Web Audio não faz nada nem lança", () => {
    const som = criarSom(() => null);
    expect(() => {
      som.preparar();
      som.tocar();
    }).not.toThrow();
  });

  it("erro do navegador ao criar ou tocar é engolido", () => {
    expect(() =>
      criarSom(() => {
        throw new Error("sem áudio");
      }).tocar(),
    ).not.toThrow();

    const { contexto } = contextoFalso();
    contexto.createOscillator = () => {
      throw new Error("contexto fechado");
    };
    expect(() => criarSom(() => contexto).tocar()).not.toThrow();
  });
});
