import { estadoDoTimer, iniciarTimer, restante, type EstadoTimer } from "@/lib/meta/timer";

// Descanso entre as séries. O que vale é o instante de término (`termina_em`), guardado no
// aparelho: com a tela bloqueada o navegador congela os intervalos, mas o relógio segue, e ao
// voltar o tempo certo aparece. O controlador não conhece React nem o navegador: tudo que ele usa
// (relógio, armazenamento, eventos de visibilidade) entra por `DepsTimer`, e por isso o teste
// roda com relógio falso.

export const CHAVE_DESCANSO = "pentagon:meta:descanso";

/** Descanso maior que isso é dado corrompido (a ficha usa 60 e 120 s). */
const DURACAO_MAX_S = 1800;
/** Folga para o relógio do aparelho ser acertado para trás sem descartar um descanso válido. */
const FOLGA_RELOGIO_MS = 5000;

export type FaseDescanso = EstadoTimer;

/** Foto do descanso. O objeto só muda quando algum campo muda (serve para `useSyncExternalStore`). */
export type EstadoDescanso = {
  fase: FaseDescanso;
  /** Segundos que faltam, arredondados para cima. */
  restanteS: number;
  /** Instante de término em ms, ou null sem descanso. */
  terminaEm: number | null;
  duracaoS: number;
};

export const DESCANSO_PARADO: EstadoDescanso = {
  fase: "parado",
  restanteS: 0,
  terminaEm: null,
  duracaoS: 0,
};

type Armazenamento = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type FonteDeEventos = Pick<EventTarget, "addEventListener" | "removeEventListener">;

export type DepsTimer = {
  agora: () => Date;
  /** Null quando o aparelho não deixa guardar (o descanso funciona, mas não sobrevive a recarregar). */
  armazenamento: Armazenamento | null;
  /** `document`: avisa `visibilitychange` quando a tela volta. */
  documento: (FonteDeEventos & { visibilityState?: string }) | null;
  /** `window`: `focus` e `pageshow` também reconferem o relógio. */
  janela: FonteDeEventos | null;
  /** Chamado uma vez, quando um descanso que corria chega ao fim. */
  aoAcabar?: () => void;
  /** De quanto em quanto tempo a tela confere o relógio enquanto corre. */
  intervaloMs?: number;
};

export type TimerDescanso = {
  obterEstado: () => EstadoDescanso;
  obterEstadoServidor: () => EstadoDescanso;
  /** Para `useSyncExternalStore`: o primeiro ouvinte liga os eventos e o intervalo. */
  assinar: (ouvinte: () => void) => () => void;
  /** Começa um descanso de `duracaoS` segundos a partir de agora. Devolve o estado anterior. */
  iniciar: (duracaoS: number) => EstadoDescanso;
  /** Volta ao estado anterior (a gravação da série falhou e o descanso não devia ter começado). */
  restaurar: (anterior: EstadoDescanso) => void;
  pular: () => void;
  /** Troca o aviso de fim (a tela renderiza de novo e o aviso novo precisa valer). */
  definirAoAcabar: (aviso: (() => void) | undefined) => void;
};

export function criarTimerDescanso(deps: DepsTimer): TimerDescanso {
  const intervaloMs = deps.intervaloMs ?? 250;
  const ouvintes = new Set<() => void>();
  let estado = DESCANSO_PARADO;
  let terminaEm: number | null = null;
  let duracaoS = 0;
  let intervalo: ReturnType<typeof setInterval> | null = null;
  let aoAcabar = deps.aoAcabar;

  function esquecer() {
    try {
      deps.armazenamento?.removeItem(CHAVE_DESCANSO);
    } catch {
      // Armazenamento bloqueado: o descanso segue só na memória.
    }
  }

  function guardar() {
    if (terminaEm === null) return esquecer();
    try {
      const salvo = { termina_em: new Date(terminaEm).toISOString(), duracao_s: duracaoS };
      deps.armazenamento?.setItem(CHAVE_DESCANSO, JSON.stringify(salvo));
    } catch {
      // Armazenamento cheio ou bloqueado: o descanso segue só na memória.
    }
  }

  /** Lê o que ficou guardado. Dado ilegível, absurdo ou já vencido é descartado. */
  function carregar() {
    let bruto: string | null = null;
    try {
      bruto = deps.armazenamento?.getItem(CHAVE_DESCANSO) ?? null;
    } catch {
      return;
    }
    if (bruto === null) return;
    const agora = deps.agora().getTime();
    let valido: { termina: number; duracao: number } | null = null;
    try {
      const dado: unknown = JSON.parse(bruto);
      const o = dado && typeof dado === "object" ? (dado as Record<string, unknown>) : {};
      const termina = typeof o.termina_em === "string" ? new Date(o.termina_em).getTime() : NaN;
      const duracao = o.duracao_s;
      if (
        Number.isFinite(termina) &&
        typeof duracao === "number" &&
        Number.isFinite(duracao) &&
        duracao >= 0 &&
        duracao <= DURACAO_MAX_S &&
        termina > agora &&
        termina <= agora + duracao * 1000 + FOLGA_RELOGIO_MS
      ) {
        valido = { termina, duracao };
      }
    } catch {
      // JSON ilegível: cai no descarte abaixo.
    }
    if (!valido) {
      terminaEm = null;
      guardar();
      return;
    }
    terminaEm = valido.termina;
    duracaoS = valido.duracao;
  }

  function publicar(proximo: EstadoDescanso) {
    const igual =
      proximo.fase === estado.fase &&
      proximo.restanteS === estado.restanteS &&
      proximo.terminaEm === estado.terminaEm &&
      proximo.duracaoS === estado.duracaoS;
    if (igual) return;
    estado = proximo;
    ouvintes.forEach((o) => o());
  }

  /** Confere o relógio: chamado a cada intervalo e quando a tela volta. */
  function atualizar() {
    const agora = deps.agora();
    const fim = terminaEm === null ? null : new Date(terminaEm);
    const fase = estadoDoTimer(fim, agora);
    const anterior = estado.fase;
    publicar(
      fase === "parado"
        ? DESCANSO_PARADO
        : { fase, restanteS: restante(fim, agora), terminaEm, duracaoS },
    );
    if (fase === "correndo") ligarIntervalo();
    else desligarIntervalo();
    if (fase === "acabou" && anterior === "correndo") {
      // Já cumpriu o descanso: recarregar a página não deve tocar de novo.
      esquecer();
      aoAcabar?.();
    }
  }

  function ligarIntervalo() {
    if (intervalo !== null || ouvintes.size === 0) return;
    intervalo = setInterval(atualizar, intervaloMs);
  }
  function desligarIntervalo() {
    if (intervalo === null) return;
    clearInterval(intervalo);
    intervalo = null;
  }

  const aoVoltar = () => {
    if (deps.documento?.visibilityState !== "hidden") atualizar();
  };

  function assinar(ouvinte: () => void) {
    ouvintes.add(ouvinte);
    if (ouvintes.size === 1) {
      carregar();
      deps.documento?.addEventListener("visibilitychange", aoVoltar);
      deps.janela?.addEventListener("focus", aoVoltar);
      deps.janela?.addEventListener("pageshow", aoVoltar);
      atualizar();
    }
    return () => {
      ouvintes.delete(ouvinte);
      if (ouvintes.size > 0) return;
      deps.documento?.removeEventListener("visibilitychange", aoVoltar);
      deps.janela?.removeEventListener("focus", aoVoltar);
      deps.janela?.removeEventListener("pageshow", aoVoltar);
      desligarIntervalo();
    };
  }

  function iniciar(duracao: number) {
    const anterior = estado;
    const fim = iniciarTimer(deps.agora(), duracao);
    terminaEm = fim.getTime();
    duracaoS = Math.max(0, Number.isFinite(duracao) ? duracao : 0);
    guardar();
    atualizar();
    return anterior;
  }

  function restaurar(anterior: EstadoDescanso) {
    if (anterior.fase === "correndo" && anterior.terminaEm !== null) {
      terminaEm = anterior.terminaEm;
      duracaoS = anterior.duracaoS;
    } else {
      terminaEm = null;
      duracaoS = 0;
    }
    guardar();
    atualizar();
  }

  function pular() {
    terminaEm = null;
    duracaoS = 0;
    guardar();
    atualizar();
  }

  return {
    obterEstado: () => estado,
    obterEstadoServidor: () => DESCANSO_PARADO,
    assinar,
    iniciar,
    restaurar,
    pular,
    definirAoAcabar: (aviso) => {
      aoAcabar = aviso;
    },
  };
}

/** Dependências reais do navegador. No servidor tudo é null e o controlador nunca é assinado. */
export function depsDoNavegador(): Omit<DepsTimer, "aoAcabar"> {
  let armazenamento: Armazenamento | null = null;
  try {
    // Só ler a propriedade já pode lançar (Safari em aba privada, cookies bloqueados).
    armazenamento = typeof window === "undefined" ? null : window.localStorage;
  } catch {
    armazenamento = null;
  }
  return {
    agora: () => new Date(),
    armazenamento,
    documento: typeof document === "undefined" ? null : document,
    janela: typeof window === "undefined" ? null : window,
  };
}
