"use client";

import { useEffect } from "react";

/**
 * O Safari do iPhone e do iPad ignora `user-scalable=no` em parte dos casos e dispara os eventos
 * proprietários de pinça. Cancelá-los no documento é o que segura a escala em 1.
 */
export function BloqueioDeZoom() {
  useEffect(() => {
    const cancelar = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", cancelar, { passive: false });
    document.addEventListener("gesturechange", cancelar, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", cancelar);
      document.removeEventListener("gesturechange", cancelar);
    };
  }, []);
  return null;
}
