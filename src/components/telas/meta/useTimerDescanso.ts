"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { criarTimerDescanso, depsDoNavegador } from "./treino-timer";

/**
 * O descanso entre as séries. Casca fina sobre `criarTimerDescanso` (a regra e os testes estão lá):
 * o estado chega por `useSyncExternalStore`, então a tela só redesenha quando o segundo muda.
 */
export function useTimerDescanso(aoAcabar: () => void) {
  const [timer] = useState(() => criarTimerDescanso(depsDoNavegador()));
  useEffect(() => {
    timer.definirAoAcabar(aoAcabar);
    return () => timer.definirAoAcabar(undefined);
  }, [timer, aoAcabar]);
  const estado = useSyncExternalStore(timer.assinar, timer.obterEstado, timer.obterEstadoServidor);
  return { estado, iniciar: timer.iniciar, restaurar: timer.restaurar, pular: timer.pular };
}

export type TimerDaTela = ReturnType<typeof useTimerDescanso>;
