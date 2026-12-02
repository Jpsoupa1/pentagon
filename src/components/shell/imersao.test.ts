import { describe, expect, it } from "vitest";
import {
  aoRolar,
  CHAVE_AVISO,
  CHAVE_IMERSAO,
  criarArmazem,
  ehAparelhoApple,
  ehAtalhoDeImersao,
  ehCampoDeTexto,
  type Rastro,
} from "./imersao";

/** Storage em memória, o bastante para o armazém. */
function storageEmMemoria(inicial: Record<string, string> = {}) {
  const dados = new Map(Object.entries(inicial));
  return {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, v),
    dados,
  } as unknown as Storage & { dados: Map<string, string> };
}

/** Storage como o do Safari em modo privado ou com cookies bloqueados: todo acesso lança. */
const storageQueLanca = () => {
  throw new DOMException("bloqueado", "SecurityError");
};

describe("armazém da imersão", () => {
  it("abre desligado quando nada foi guardado", () => {
    expect(criarArmazem(() => storageEmMemoria()).ler()).toBe(false);
  });

  it("guarda e lê { ligada } na chave versionada", () => {
    const storage = storageEmMemoria();
    const armazem = criarArmazem(() => storage);
    armazem.definir(true);
    expect(JSON.parse(storage.dados.get(CHAVE_IMERSAO)!)).toEqual({ ligada: true });
    // Uma instância nova (app reaberto) lê o que ficou no aparelho.
    expect(criarArmazem(() => storage).ler()).toBe(true);
  });

  it("avisa os ouvintes a cada mudança e para depois de assinar de volta", () => {
    const armazem = criarArmazem(() => storageEmMemoria());
    let chamadas = 0;
    const parar = armazem.assinar(() => chamadas++);
    armazem.definir(true);
    parar();
    armazem.definir(false);
    expect(chamadas).toBe(1);
  });

  it("valor corrompido ou de outro formato abre normal", () => {
    for (const bruto of ["não é json", "null", '"ligada"', '{"ligada":"sim"}', "[]"]) {
      const armazem = criarArmazem(() => storageEmMemoria({ [CHAVE_IMERSAO]: bruto }));
      expect(armazem.ler(), bruto).toBe(false);
    }
  });

  it("sem acesso ao localStorage: abre normal e a imersão liga só na sessão", () => {
    const armazem = criarArmazem(storageQueLanca);
    expect(armazem.ler()).toBe(false);
    expect(() => armazem.definir(true)).not.toThrow();
    expect(armazem.ler()).toBe(true);
    armazem.definir(false);
    expect(armazem.ler()).toBe(false);
  });

  it("sem acesso só para gravar (cota cheia): a escolha vale na sessão", () => {
    const armazem = criarArmazem(
      () =>
        ({
          getItem: () => null,
          setItem: storageQueLanca,
        }) as unknown as Storage,
    );
    armazem.definir(true);
    expect(armazem.ler()).toBe(true);
  });

  it("o aviso da primeira vez sai uma vez por aparelho", () => {
    const storage = storageEmMemoria();
    const armazem = criarArmazem(() => storage);
    expect(armazem.jaViuAviso()).toBe(false);
    armazem.marcarAvisoVisto();
    expect(storage.dados.get(CHAVE_AVISO)).toBe("1");
    expect(criarArmazem(() => storage).jaViuAviso()).toBe(true);
  });

  it("sem acesso ao localStorage o aviso não se repete na mesma sessão", () => {
    const armazem = criarArmazem(storageQueLanca);
    expect(armazem.jaViuAviso()).toBe(false);
    expect(() => armazem.marcarAvisoVisto()).not.toThrow();
    expect(armazem.jaViuAviso()).toBe(true);
  });
});

describe("rolagem que esconde a barra de abas", () => {
  const MAX = 2000;
  const inicio: Rastro = { escondida: false, ancora: 0 };

  it("some depois de rolar 24 px para baixo, não antes", () => {
    expect(aoRolar({ escondida: false, ancora: 100 }, 123, MAX).escondida).toBe(false);
    expect(aoRolar({ escondida: false, ancora: 100 }, 124, MAX).escondida).toBe(true);
  });

  it("volta depois de rolar 8 px para cima, não antes", () => {
    const escondida: Rastro = { escondida: true, ancora: 500 };
    expect(aoRolar(escondida, 493, MAX).escondida).toBe(true);
    expect(aoRolar(escondida, 492, MAX).escondida).toBe(false);
  });

  it("a âncora acompanha a rolagem: descer devagar também esconde", () => {
    let r = { ...inicio, ancora: 50 };
    for (let y = 51; y <= 80; y++) r = aoRolar(r, y, MAX);
    expect(r.escondida).toBe(true);
  });

  it("volta no topo e no fim da página, inclusive no repuxo do iOS", () => {
    const escondida: Rastro = { escondida: true, ancora: 900 };
    expect(aoRolar(escondida, 0, MAX).escondida).toBe(false);
    expect(aoRolar(escondida, -30, MAX).escondida).toBe(false);
    expect(aoRolar(escondida, MAX, MAX).escondida).toBe(false);
    expect(aoRolar(escondida, MAX + 40, MAX).escondida).toBe(false);
  });

  it("no topo ou no fim não esconde, mesmo rolando para baixo", () => {
    expect(aoRolar({ escondida: false, ancora: 1960 }, MAX - 1, MAX).escondida).toBe(false);
  });

  it("subir move a âncora: a contagem de 24 px recomeça do ponto mais alto", () => {
    // Sobe até 290 e desce 20 (total de 30 desde o início): a contagem vale desde 290.
    let r: Rastro = { escondida: false, ancora: 300 };
    for (const y of [290, 310]) r = aoRolar(r, y, MAX);
    expect(r.escondida).toBe(false);
    expect(aoRolar(r, 314, MAX).escondida).toBe(true);
  });
});

describe("atalho do modo imersão", () => {
  const tecla = (extra: Partial<Parameters<typeof ehAtalhoDeImersao>[0]>) => ({
    key: "\\",
    code: "Backslash",
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    ...extra,
  });

  it("Ctrl \\ fora da Apple, ⌘ \\ na Apple", () => {
    expect(ehAtalhoDeImersao(tecla({ ctrlKey: true }), false)).toBe(true);
    expect(ehAtalhoDeImersao(tecla({ metaKey: true }), true)).toBe(true);
  });

  it("nega o modificador do outro sistema e a barra sem modificador", () => {
    expect(ehAtalhoDeImersao(tecla({ metaKey: true }), false)).toBe(false);
    expect(ehAtalhoDeImersao(tecla({ ctrlKey: true }), true)).toBe(false);
    expect(ehAtalhoDeImersao(tecla({}), false)).toBe(false);
  });

  it("nega Alt e Shift junto e outras teclas", () => {
    expect(ehAtalhoDeImersao(tecla({ ctrlKey: true, altKey: true }), false)).toBe(false);
    expect(ehAtalhoDeImersao(tecla({ ctrlKey: true, shiftKey: true }), false)).toBe(false);
    expect(ehAtalhoDeImersao(tecla({ ctrlKey: true, key: "k", code: "KeyK" }), false)).toBe(false);
  });

  it("reconhece a barra invertida de teclado ABNT2 pelo code", () => {
    expect(ehAtalhoDeImersao(tecla({ ctrlKey: true, key: "]", code: "Backslash" }), false)).toBe(
      true,
    );
  });

  it("campos de texto seguram o atalho", () => {
    for (const tagName of ["INPUT", "textarea", "Select"]) {
      expect(ehCampoDeTexto({ tagName }), tagName).toBe(true);
    }
    expect(ehCampoDeTexto({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(ehCampoDeTexto({ tagName: "BUTTON", isContentEditable: false })).toBe(false);
    expect(ehCampoDeTexto(null)).toBe(false);
  });

  it("reconhece aparelhos da Apple, inclusive o iPad que se diz Mac", () => {
    for (const p of ["MacIntel", "iPhone", "iPad"]) expect(ehAparelhoApple(p), p).toBe(true);
    for (const p of ["Linux x86_64", "Win32"]) expect(ehAparelhoApple(p), p).toBe(false);
  });
});
