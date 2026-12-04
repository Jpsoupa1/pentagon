// Aviso sonoro do fim do descanso: dois bipes curtos gerados por Web Audio, sem arquivo de áudio.
// O navegador só libera o som depois de um toque do aluno, então `preparar` roda no toque do check
// e `tocar` usa o contexto que já estava liberado. Se o som não sair, o aviso visual cobre.

type No = { connect: (destino: unknown) => unknown };
type Parametro = {
  value: number;
  setValueAtTime: (valor: number, em: number) => unknown;
  exponentialRampToValueAtTime: (valor: number, em: number) => unknown;
};

export type ContextoDeSom = {
  currentTime: number;
  destination: unknown;
  resume?: () => Promise<void>;
  createOscillator: () => No & {
    type: string;
    frequency: Parametro;
    start: (em: number) => void;
    stop: (em: number) => void;
  };
  createGain: () => No & { gain: Parametro };
};

const FREQUENCIA_HZ = 880;
const VOLUME = 0.25;
/** Instantes de cada bipe (s) e a duração de cada um. */
const BIPES_S = [0, 0.22];
const DURACAO_S = 0.16;

export function criarSom(fabrica: () => ContextoDeSom | null) {
  let contexto: ContextoDeSom | null = null;

  function obter() {
    try {
      contexto ??= fabrica();
    } catch {
      contexto = null;
    }
    return contexto;
  }

  return {
    /** Chame num toque do aluno: cria e libera o contexto de áudio. */
    preparar() {
      void obter()
        ?.resume?.()
        .catch(() => {});
    },
    tocar() {
      const c = obter();
      if (!c) return;
      try {
        void c.resume?.().catch(() => {});
        for (const inicio of BIPES_S) {
          const t = c.currentTime + inicio;
          const osc = c.createOscillator();
          const ganho = c.createGain();
          osc.type = "sine";
          osc.frequency.value = FREQUENCIA_HZ;
          // Sobe e desce rápido: sem o estalo de ligar e desligar o som de uma vez.
          ganho.gain.setValueAtTime(0.0001, t);
          ganho.gain.exponentialRampToValueAtTime(VOLUME, t + 0.02);
          ganho.gain.exponentialRampToValueAtTime(0.0001, t + DURACAO_S);
          osc.connect(ganho);
          ganho.connect(c.destination);
          osc.start(t);
          osc.stop(t + DURACAO_S + 0.02);
        }
      } catch {
        // Sem som: o aviso visual continua valendo.
      }
    },
  };
}

/** O som real da página. No servidor a fábrica devolve null e nada acontece. */
export const som = criarSom(() => {
  if (typeof window === "undefined") return null;
  const Contexto =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Contexto ? (new Contexto() as unknown as ContextoDeSom) : null;
});
