/**
 * Regras puras do modo imersão (sem React nem DOM, para testar em Node): a memória no aparelho,
 * o rastreio da rolagem que esconde a barra de abas e o reconhecimento do atalho.
 */

export const CHAVE_IMERSAO = "pentagon.imersao.v1";
export const CHAVE_AVISO = "pentagon.imersao.aviso.v1";

/** A partir daqui a navegação é a barra lateral (e a doca, na imersão); abaixo, a barra de abas. */
export const CONSULTA_LARGA = "(min-width: 900px)";

/** Quanto rolar para baixo até a barra sumir e quanto rolar para cima até ela voltar. */
export const LIMIAR_ESCONDER = 24;
export const LIMIAR_MOSTRAR = 8;

type Ouvinte = () => void;

/**
 * A escolha de imersão no aparelho: `{ "ligada": boolean }` em `localStorage`. Sem acesso ao
 * armazenamento (modo privado, cota, política), a leitura devolve "desligada" e a escolha vale só
 * na sessão, guardada em memória. Serve de fonte externa para o `useSyncExternalStore`.
 */
export function criarArmazem(obter: () => Storage = () => window.localStorage) {
  let memoria: boolean | null = null;
  let avisoVisto = false;
  const ouvintes = new Set<Ouvinte>();

  const lerDoAparelho = (): boolean => {
    try {
      const bruto = obter().getItem(CHAVE_IMERSAO);
      if (!bruto) return false;
      const valor: unknown = JSON.parse(bruto);
      return (
        typeof valor === "object" &&
        valor !== null &&
        (valor as { ligada?: unknown }).ligada === true
      );
    } catch {
      return false;
    }
  };

  return {
    ler(): boolean {
      memoria ??= lerDoAparelho();
      return memoria;
    },
    definir(ligada: boolean) {
      memoria = ligada;
      try {
        obter().setItem(CHAVE_IMERSAO, JSON.stringify({ ligada }));
      } catch {
        // Sem acesso: a escolha fica só em memória, até fechar o app.
      }
      ouvintes.forEach((o) => o());
    },
    assinar(ouvinte: Ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
    /** O aviso de primeira vez sai uma vez por aparelho; sem acesso, uma vez por sessão. */
    jaViuAviso(): boolean {
      if (avisoVisto) return true;
      try {
        return obter().getItem(CHAVE_AVISO) === "1";
      } catch {
        return false;
      }
    },
    marcarAvisoVisto() {
      avisoVisto = true;
      try {
        obter().setItem(CHAVE_AVISO, "1");
      } catch {
        // Sem acesso: `avisoVisto` em memória já evita repetir na sessão.
      }
    },
  };
}

export type Rastro = { escondida: boolean; ancora: number };

/**
 * Decide se a barra de abas some ou volta a cada passo da rolagem. `ancora` é o ponto de onde a
 * direção atual começou: ela acompanha a rolagem até a direção virar. No topo e no fim da página a
 * barra sempre aparece (inclui o repuxo do iOS, com `y` fora de 0 e `maximo`).
 */
export function aoRolar(rastro: Rastro, y: number, maximo: number): Rastro {
  if (y <= 0 || y >= maximo - 2) return { escondida: false, ancora: y };
  if (rastro.escondida) {
    const ancora = Math.max(rastro.ancora, y);
    return ancora - y >= LIMIAR_MOSTRAR
      ? { escondida: false, ancora: y }
      : { escondida: true, ancora };
  }
  const ancora = Math.min(rastro.ancora, y);
  return y - ancora >= LIMIAR_ESCONDER
    ? { escondida: true, ancora: y }
    : { escondida: false, ancora };
}

export type TeclaDoAtalho = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey"
>;

/** ⌘ \ nos aparelhos da Apple, Ctrl \ nos demais. */
export function ehAtalhoDeImersao(e: TeclaDoAtalho, apple: boolean): boolean {
  if (e.altKey || e.shiftKey) return false;
  if (e.key !== "\\" && e.code !== "Backslash") return false;
  return apple ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
}

/** O foco está num lugar onde a pessoa digita: o atalho não age. */
export function ehCampoDeTexto(el: { tagName?: string; isContentEditable?: boolean } | null) {
  if (!el) return false;
  const tag = el.tagName?.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable === true;
}

/** iPadOS se apresenta como "MacIntel": também conta como Apple. */
export const ehAparelhoApple = (plataforma: string) => /Mac|iPhone|iPad|iPod/i.test(plataforma);
