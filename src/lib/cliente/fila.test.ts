import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enfileirar, esvaziarFila, limparDadosLocais, listarPendentes, sincronizar } from "./fila";

// IndexedDB mínimo em memória: só o que a fila usa (add, getAll, count, delete numa loja).
function instalarBancoFalso() {
  const itens = new Map<number, Record<string, unknown>>();
  let proximo = 1;
  const pedido = <T>(valor: () => T) => {
    const req = { result: undefined as T };
    queueMicrotask(() => {
      req.result = valor();
    });
    return req as unknown as IDBRequest<T>;
  };
  const loja = {
    add: (v: Record<string, unknown>) =>
      pedido(() => {
        const id = proximo++;
        itens.set(id, { ...v, id });
        return id;
      }),
    getAll: () => pedido(() => [...itens.values()]),
    count: () => pedido(() => itens.size),
    delete: (id: number) => pedido(() => void itens.delete(id)),
  };
  const db = {
    close: () => undefined,
    objectStoreNames: { contains: () => true },
    transaction: () => {
      const tx: { objectStore: () => typeof loja; oncomplete?: () => void } = {
        objectStore: () => loja,
      };
      setTimeout(() => tx.oncomplete?.(), 0);
      return tx;
    },
  };
  vi.stubGlobal("indexedDB", {
    open: () => {
      const req: { result: typeof db; onsuccess?: () => void } = { result: db };
      setTimeout(() => req.onsuccess?.(), 0);
      return req;
    },
  });
}

const resposta = (status: number) => new Response("{}", { status });
const pausa = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

beforeEach(() => {
  instalarBancoFalso();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("navigator", { onLine: true });
});

afterEach(() => vi.unstubAllGlobals());

describe("fila offline", () => {
  it("duas chamadas simultâneas a sincronizar compartilham a mesma promessa", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        await pausa(10);
        return resposta(200);
      }),
    );
    await enfileirar({ metodo: "PUT", url: "/serie/1", corpo: {} });
    const a = sincronizar();
    const b = sincronizar();
    expect(b).toBe(a);
    expect(await a).toEqual({ enviados: 1, descartados: 0 });
    expect(await listarPendentes()).toHaveLength(0);
    expect(sincronizar()).not.toBe(a);
  });

  it("com fetch lento, o Concluir enfileirado só sai depois do último PUT de série", async () => {
    const ordem: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        await pausa(10);
        ordem.push(url);
        return resposta(200);
      }),
    );
    await enfileirar({ metodo: "PUT", url: "/serie/1", corpo: {} });
    await enfileirar({ metodo: "PUT", url: "/serie/2", corpo: {} });
    await enfileirar({ metodo: "POST", url: "/concluir" });
    void sincronizar(); // o FilaOffline já está esvaziando quando o usuário toca Concluir
    expect(await esvaziarFila()).toBe(true);
    expect(ordem).toEqual(["/serie/1", "/serie/2", "/concluir"]);
  });

  it("caso negado: após 5xx a série segue na fila e o Concluir não é enviado antes dela", async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        urls.push(url);
        return resposta(503);
      }),
    );
    await enfileirar({ metodo: "PUT", url: "/serie/1", corpo: {} });
    await enfileirar({ metodo: "POST", url: "/concluir" });
    expect(await esvaziarFila()).toBe(false);
    expect(urls).toEqual(["/serie/1"]);
    expect((await listarPendentes()).map((p) => p.url)).toEqual(["/serie/1", "/concluir"]);
  });
});

describe("limparDadosLocais", () => {
  it("apaga os caches paginas e apis e o banco da fila", async () => {
    const apagados: string[] = [];
    vi.stubGlobal("caches", { delete: async (n: string) => void apagados.push(n) });
    const bancos: string[] = [];
    vi.stubGlobal("indexedDB", {
      deleteDatabase: (nome: string) => {
        bancos.push(nome);
        const req: { onsuccess?: () => void } = {};
        setTimeout(() => req.onsuccess?.(), 0);
        return req;
      },
    });
    await limparDadosLocais();
    expect(apagados.sort()).toEqual(["apis", "paginas"]);
    expect(bancos).toEqual(["pentagon"]);
  });

  it("não lança se a limpeza falha ou o navegador não tem as APIs", async () => {
    vi.stubGlobal("caches", {
      delete: async () => {
        throw new Error("falhou");
      },
    });
    vi.stubGlobal("indexedDB", undefined);
    await expect(limparDadosLocais()).resolves.toBeUndefined();
  });
});
