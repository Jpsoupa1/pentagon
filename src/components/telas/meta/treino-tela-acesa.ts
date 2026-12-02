// Mantém a tela acesa durante o treino (Wake Lock), se o aparelho tiver. O navegador solta a trava
// sozinho quando a aba some; por isso ela é pedida de novo quando a aba volta. Falhar não é erro:
// poupança de bateria e navegadores sem suporte seguem sem a trava, e o descanso não depende dela.

type Trava = { released: boolean; release: () => Promise<void> };

export type DepsTelaAcesa = {
  /** `navigator.wakeLock`; ausente em navegador sem suporte. */
  wakeLock: { request: (tipo: "screen") => Promise<Trava> } | undefined;
  documento: Pick<EventTarget, "addEventListener" | "removeEventListener"> & {
    visibilityState: string;
  };
};

/** Liga a trava e devolve a função que desliga (tira o ouvinte e solta a trava). */
export function manterTelaAcesa({ wakeLock, documento }: DepsTelaAcesa): () => void {
  if (!wakeLock) return () => {};
  let trava: Trava | null = null;
  let pedindo = false;
  let ativo = true;

  async function pedir() {
    if (!ativo || pedindo || documento.visibilityState !== "visible") return;
    if (trava && !trava.released) return;
    pedindo = true;
    try {
      const nova = await wakeLock!.request("screen");
      if (ativo) trava = nova;
      else void nova.release().catch(() => {});
    } catch {
      // Bateria fraca ou permissão negada: segue sem a trava.
    } finally {
      pedindo = false;
    }
  }

  const aoMudarVisibilidade = () => void pedir();
  documento.addEventListener("visibilitychange", aoMudarVisibilidade);
  void pedir();

  return () => {
    ativo = false;
    documento.removeEventListener("visibilitychange", aoMudarVisibilidade);
    void trava?.release().catch(() => {});
    trava = null;
  };
}
