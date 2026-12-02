"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { varianteDoFundo } from "./fundo";
import s from "./FundoVivo.module.css";

/**
 * Fundo vivo: cor base da área e duas ou três manchas desfocadas à deriva (só transform e opacity).
 * As manchas somem com prefers-reduced-motion e com data-movimento="off" no <html>, e pausam
 * quando a aba fica oculta. Decorativo: aria-hidden.
 */
export function FundoVivo() {
  const caminho = usePathname();
  const variante = varianteDoFundo(caminho);
  const daMeta = caminho === "/meta" || caminho.startsWith("/meta/");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sincronizar = () => {
      el.dataset.pausado = String(document.hidden);
    };
    sincronizar();
    document.addEventListener("visibilitychange", sincronizar);
    return () => document.removeEventListener("visibilitychange", sincronizar);
  }, []);

  return (
    <div
      ref={ref}
      className={s.fundo}
      data-variante={variante}
      data-meta={daMeta || undefined}
      aria-hidden
    >
      <span className={`${s.mancha} ${s.m1}`} />
      <span className={`${s.mancha} ${s.m2}`} />
      <span className={`${s.mancha} ${s.m3}`} />
    </div>
  );
}
