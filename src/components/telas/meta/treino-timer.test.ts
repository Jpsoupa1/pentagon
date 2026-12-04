import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHAVE_DESCANSO,
  DESCANSO_PARADO,
  criarTimerDescanso,
  type DepsTimer,
} from "./treino-timer";

// Relógio falso: `vi.setSystemTime` anda com a hora sem disparar os intervalos, que é o que a tela
// bloqueada faz com o navegador (a hora segue, os timers ficam parados).

const INICIO = new Date("2026-12-07T19:00:00Z");

function armazenamentoFalso(inicial: Record<string, string> = {}) {
  const dados = new Map(Object.entries(inicial));
  return {
    dados,
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, v),
    removeItem: (k: string) => void dados.delete(k),
  };
}

function ambiente(armazenamento = armazenamentoFalso()) {
  const documento = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const janela = new EventTarget();
  const aoAcabar = vi.fn();
  const deps: DepsTimer = {
    agora: () => new Date(),
    armazenamento,
    documento,
    janela,
    aoAcabar,
  };
  const timer = criarTimerDescanso(deps);
  const ouvinte = vi.fn();
  const parar = timer.assinar(ouvinte);
  return { timer, armazenamento, documento, janela, aoAcabar, ouvinte, parar, deps };
}

/** Bloqueia a tela: a hora anda `segundos` sem rodar nenhum intervalo. */
function bloquearPor(segundos: number, documento: { visibilityState: string } & EventTarget) {
  documento.visibilityState = "hidden";
  documento.dispatchEvent(new Event("visibilitychange"));
  vi.setSystemTime(new Date(Date.now() + segundos * 1000));
  documento.visibilityState = "visible";
  documento.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(INICIO);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("descanso por instante de término", () => {
  it("começa parado, sem término", () => {
    const { timer } = ambiente();
    expect(timer.obterEstado()).toEqual(DESCANSO_PARADO);
  });

  it("iniciar guarda termina_em e conta a duração inteira", () => {
    const { timer, armazenamento } = ambiente();
    timer.iniciar(120);
    expect(timer.obterEstado()).toMatchObject({ fase: "correndo", restanteS: 120, duracaoS: 120 });
    expect(JSON.parse(armazenamento.dados.get(CHAVE_DESCANSO)!)).toEqual({
      termina_em: "2026-12-07T19:02:00.000Z",
      duracao_s: 120,
    });
  });

  it("o intervalo faz a contagem andar de segundo em segundo", () => {
    const { timer } = ambiente();
    timer.iniciar(120);
    vi.advanceTimersByTime(1000);
    expect(timer.obterEstado().restanteS).toBe(119);
    vi.advanceTimersByTime(59_000);
    expect(timer.obterEstado().restanteS).toBe(60);
  });

  it("tela bloqueada por 90 s: ao voltar faltam 30 s, não 120", () => {
    const { timer, documento } = ambiente();
    timer.iniciar(120);
    bloquearPor(90, documento);
    expect(timer.obterEstado()).toMatchObject({ fase: "correndo", restanteS: 30 });
  });

  it("a hora anda e o aparelho não avisa: sem o evento o estado fica velho, com ele acerta", () => {
    const { timer, documento } = ambiente();
    timer.iniciar(120);
    vi.setSystemTime(new Date(INICIO.getTime() + 90_000));
    expect(timer.obterEstado().restanteS).toBe(120);
    documento.dispatchEvent(new Event("visibilitychange"));
    expect(timer.obterEstado().restanteS).toBe(30);
  });

  it("focus e pageshow também conferem o relógio", () => {
    const { timer, janela } = ambiente();
    timer.iniciar(120);
    vi.setSystemTime(new Date(INICIO.getTime() + 20_000));
    janela.dispatchEvent(new Event("focus"));
    expect(timer.obterEstado().restanteS).toBe(100);
    vi.setSystemTime(new Date(INICIO.getTime() + 40_000));
    janela.dispatchEvent(new Event("pageshow"));
    expect(timer.obterEstado().restanteS).toBe(80);
  });

  it("não confere o relógio com a tela ainda escondida", () => {
    const { timer, documento } = ambiente();
    timer.iniciar(120);
    documento.visibilityState = "hidden";
    vi.setSystemTime(new Date(INICIO.getTime() + 50_000));
    documento.dispatchEvent(new Event("visibilitychange"));
    expect(timer.obterEstado().restanteS).toBe(120);
  });
});

describe("fim do descanso", () => {
  it("acaba com o relógio parado em 0, chama aoAcabar uma vez e esquece o término", () => {
    const { timer, aoAcabar, armazenamento } = ambiente();
    timer.iniciar(60);
    vi.advanceTimersByTime(60_000);
    expect(timer.obterEstado()).toMatchObject({ fase: "acabou", restanteS: 0 });
    expect(aoAcabar).toHaveBeenCalledTimes(1);
    expect(armazenamento.dados.has(CHAVE_DESCANSO)).toBe(false);
    vi.advanceTimersByTime(10_000);
    expect(aoAcabar).toHaveBeenCalledTimes(1);
  });

  it("acabou durante a tela bloqueada: ao voltar mostra o fim e avisa uma vez", () => {
    const { timer, documento, aoAcabar } = ambiente();
    timer.iniciar(120);
    bloquearPor(500, documento);
    expect(timer.obterEstado()).toMatchObject({ fase: "acabou", restanteS: 0 });
    expect(aoAcabar).toHaveBeenCalledTimes(1);
    documento.dispatchEvent(new Event("visibilitychange"));
    expect(aoAcabar).toHaveBeenCalledTimes(1);
  });

  it("o intervalo para quando o descanso acaba", () => {
    const { timer } = ambiente();
    timer.iniciar(60);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(60_000);
    expect(timer.obterEstado().fase).toBe("acabou");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("o aviso pode ser trocado depois de criado", () => {
    const { timer, aoAcabar } = ambiente();
    const novo = vi.fn();
    timer.definirAoAcabar(novo);
    timer.iniciar(60);
    vi.advanceTimersByTime(60_000);
    expect(novo).toHaveBeenCalledTimes(1);
    expect(aoAcabar).not.toHaveBeenCalled();
  });

  it("um novo descanso depois do fim volta a correr e avisa de novo", () => {
    const { timer, aoAcabar } = ambiente();
    timer.iniciar(60);
    vi.advanceTimersByTime(60_000);
    timer.iniciar(60);
    expect(timer.obterEstado().fase).toBe("correndo");
    vi.advanceTimersByTime(60_000);
    expect(aoAcabar).toHaveBeenCalledTimes(2);
  });
});

describe("pular e restaurar", () => {
  it("pular zera o descanso, apaga o término e não avisa", () => {
    const { timer, armazenamento, aoAcabar } = ambiente();
    timer.iniciar(120);
    timer.pular();
    expect(timer.obterEstado()).toEqual(DESCANSO_PARADO);
    expect(armazenamento.dados.has(CHAVE_DESCANSO)).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(200_000);
    expect(aoAcabar).not.toHaveBeenCalled();
  });

  it("restaurar sobre um descanso que não existia volta a parado", () => {
    const { timer, armazenamento } = ambiente();
    const antes = timer.iniciar(120);
    timer.restaurar(antes);
    expect(timer.obterEstado()).toEqual(DESCANSO_PARADO);
    expect(armazenamento.dados.has(CHAVE_DESCANSO)).toBe(false);
  });

  it("restaurar sobre um descanso em curso devolve o término de antes", () => {
    const { timer } = ambiente();
    timer.iniciar(120);
    vi.advanceTimersByTime(30_000);
    const antes = timer.iniciar(60);
    expect(timer.obterEstado().restanteS).toBe(60);
    timer.restaurar(antes);
    expect(timer.obterEstado()).toMatchObject({ fase: "correndo", restanteS: 90 });
  });
});

describe("recarregar a página", () => {
  it("retoma o descanso que estava correndo", () => {
    const primeiro = ambiente();
    primeiro.timer.iniciar(120);
    primeiro.parar();

    vi.setSystemTime(new Date(INICIO.getTime() + 45_000));
    const segundo = ambiente(primeiro.armazenamento);
    expect(segundo.timer.obterEstado()).toMatchObject({
      fase: "correndo",
      restanteS: 75,
      duracaoS: 120,
    });
  });

  it("descanso que já tinha acabado não volta nem toca", () => {
    const primeiro = ambiente();
    primeiro.timer.iniciar(60);
    primeiro.parar();

    vi.setSystemTime(new Date(INICIO.getTime() + 600_000));
    const segundo = ambiente(primeiro.armazenamento);
    expect(segundo.timer.obterEstado()).toEqual(DESCANSO_PARADO);
    expect(segundo.aoAcabar).not.toHaveBeenCalled();
    expect(segundo.armazenamento.dados.has(CHAVE_DESCANSO)).toBe(false);
  });

  it.each([
    ["JSON quebrado", "{nao-e-json"],
    ["valor que não é objeto", "42"],
    ["término que não é data", JSON.stringify({ termina_em: "ontem", duracao_s: 60 })],
    ["duração negativa", JSON.stringify({ termina_em: "2026-12-07T19:01:00.000Z", duracao_s: -5 })],
    [
      "duração absurda",
      JSON.stringify({ termina_em: "2026-12-07T19:01:00.000Z", duracao_s: 99_999 }),
    ],
    [
      "duração em texto",
      JSON.stringify({ termina_em: "2026-12-07T19:01:00.000Z", duracao_s: "60" }),
    ],
    // Dura 60 s mas o término está a uma hora: alguém mexeu no valor.
    [
      "término muito além da duração",
      JSON.stringify({ termina_em: "2026-12-07T20:00:00.000Z", duracao_s: 60 }),
    ],
  ])("dado guardado inválido (%s) é descartado", (_nome, bruto) => {
    const { timer, armazenamento } = ambiente(armazenamentoFalso({ [CHAVE_DESCANSO]: bruto }));
    expect(timer.obterEstado()).toEqual(DESCANSO_PARADO);
    expect(armazenamento.dados.has(CHAVE_DESCANSO)).toBe(false);
  });
});

describe("assinatura e armazenamento", () => {
  it("sem ouvinte não existe intervalo, e sair da tela o desliga", () => {
    const { timer, parar } = ambiente();
    timer.iniciar(120);
    expect(vi.getTimerCount()).toBe(1);
    parar();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a foto só muda quando algum campo muda", () => {
    const { timer, ouvinte } = ambiente();
    timer.iniciar(120);
    const foto = timer.obterEstado();
    const chamadas = ouvinte.mock.calls.length;
    vi.advanceTimersByTime(100);
    expect(timer.obterEstado()).toBe(foto);
    expect(ouvinte.mock.calls.length).toBe(chamadas);
    vi.advanceTimersByTime(1000);
    expect(timer.obterEstado()).not.toBe(foto);
  });

  it("o servidor sempre vê o descanso parado", () => {
    const { timer } = ambiente();
    timer.iniciar(120);
    expect(timer.obterEstadoServidor()).toEqual(DESCANSO_PARADO);
  });

  it("sem armazenamento (aba privada) o descanso funciona só na memória", () => {
    const base = ambiente();
    const timer = criarTimerDescanso({ ...base.deps, armazenamento: null });
    timer.assinar(() => {});
    timer.iniciar(30);
    expect(timer.obterEstado()).toMatchObject({ fase: "correndo", restanteS: 30 });
  });

  it("armazenamento que lança não derruba o descanso", () => {
    const quebrado = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("cheio");
      },
      removeItem: () => {
        throw new Error("bloqueado");
      },
    };
    const base = ambiente();
    const timer = criarTimerDescanso({ ...base.deps, armazenamento: quebrado });
    timer.assinar(() => {});
    timer.iniciar(30);
    expect(timer.obterEstado()).toMatchObject({ fase: "correndo", restanteS: 30 });
    timer.pular();
    expect(timer.obterEstado()).toEqual(DESCANSO_PARADO);
  });

  it("duração não finita vira um descanso de 0 s, sem quebrar", () => {
    const { timer } = ambiente();
    timer.iniciar(Number.NaN);
    expect(timer.obterEstado().restanteS).toBe(0);
    expect(timer.obterEstado().duracaoS).toBe(0);
  });
});
