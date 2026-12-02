import { describe, expect, it, vi } from "vitest";
import { manterTelaAcesa } from "./treino-tela-acesa";

function ambiente(visibilidade = "visible") {
  const documento = Object.assign(new EventTarget(), { visibilityState: visibilidade });
  const travas: { released: boolean; release: ReturnType<typeof vi.fn> }[] = [];
  const request = vi.fn(async () => {
    const trava = {
      released: false,
      release: vi.fn(async () => {
        trava.released = true;
      }),
    };
    travas.push(trava);
    return trava;
  });
  return { documento, travas, request, wakeLock: { request } };
}

const esperar = () => new Promise((ok) => setTimeout(ok, 0));

/** A aba some: o navegador solta a trava sozinho. Ao voltar, `visibilitychange` dispara. */
async function esconderEVoltar(a: ReturnType<typeof ambiente>) {
  a.documento.visibilityState = "hidden";
  a.travas.forEach((t) => (t.released = true));
  a.documento.dispatchEvent(new Event("visibilitychange"));
  await esperar();
  a.documento.visibilityState = "visible";
  a.documento.dispatchEvent(new Event("visibilitychange"));
  await esperar();
}

describe("manterTelaAcesa", () => {
  it("pede a trava da tela ao abrir", async () => {
    const a = ambiente();
    manterTelaAcesa(a);
    await esperar();
    expect(a.request).toHaveBeenCalledWith("screen");
    expect(a.travas).toHaveLength(1);
  });

  it("pede de novo quando a aba volta e o navegador tinha soltado a trava", async () => {
    const a = ambiente();
    manterTelaAcesa(a);
    await esperar();
    await esconderEVoltar(a);
    expect(a.request).toHaveBeenCalledTimes(2);
  });

  it("com a trava ainda ativa não pede outra", async () => {
    const a = ambiente();
    manterTelaAcesa(a);
    await esperar();
    a.documento.dispatchEvent(new Event("visibilitychange"));
    await esperar();
    expect(a.request).toHaveBeenCalledTimes(1);
  });

  it("não pede com a aba escondida", async () => {
    const a = ambiente("hidden");
    manterTelaAcesa(a);
    await esperar();
    expect(a.request).not.toHaveBeenCalled();
  });

  it("ao sair solta a trava e para de escutar", async () => {
    const a = ambiente();
    const parar = manterTelaAcesa(a);
    await esperar();
    parar();
    expect(a.travas[0].release).toHaveBeenCalledTimes(1);
    await esconderEVoltar(a);
    expect(a.request).toHaveBeenCalledTimes(1);
  });

  it("sem suporte no navegador não faz nada nem lança", () => {
    const a = ambiente();
    expect(() => manterTelaAcesa({ wakeLock: undefined, documento: a.documento })()).not.toThrow();
  });

  it("pedido recusado (bateria fraca) é ignorado", async () => {
    const a = ambiente();
    const recusa = vi.fn(async () => {
      throw new Error("NotAllowedError");
    });
    expect(() =>
      manterTelaAcesa({ wakeLock: { request: recusa }, documento: a.documento }),
    ).not.toThrow();
    await esperar();
    expect(recusa).toHaveBeenCalledTimes(1);
  });

  it("se saiu enquanto o pedido estava no ar, solta a trava que chegou depois", async () => {
    const a = ambiente();
    let entregar!: (t: { released: boolean; release: () => Promise<void> }) => void;
    const lenta = vi.fn(
      () =>
        new Promise<{ released: boolean; release: () => Promise<void> }>((ok) => (entregar = ok)),
    );
    const parar = manterTelaAcesa({ wakeLock: { request: lenta }, documento: a.documento });
    parar();
    const release = vi.fn(async () => {});
    entregar({ released: false, release });
    await esperar();
    expect(release).toHaveBeenCalledTimes(1);
  });
});
