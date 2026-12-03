"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import s from "./Pagina.module.css";

/** Altura da barra compacta, sem a área segura: é onde o Large title "sai da tela". */
const ALTURA_BARRA = 44;

/**
 * Efeito de borda de rolagem do iOS. Fica logo abaixo do Large title: quando ele passa sob o topo,
 * a faixa de desfoque e o título compacto (17, 600, centralizado) entram em fade.
 * A faixa é decorativa (aria-hidden): o título da página continua sendo só o h1.
 */
export function BordaDeRolagem({ titulo }: { titulo: string }) {
  const marca = useRef<HTMLSpanElement>(null);
  const [compacto, setCompacto] = useState(false);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    const el = marca.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) =>
        setCompacto(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0)),
      { rootMargin: `-${ALTURA_BARRA}px 0px 0px 0px` },
    );
    obs.observe(el);
    setPronto(true); // o portal só existe no cliente
    return () => obs.disconnect();
  }, []);

  return (
    <>
      <span ref={marca} className={s.marca} aria-hidden />
      {pronto &&
        createPortal(
          <div className={s.borda} data-visivel={compacto || undefined} aria-hidden>
            <span className={s.bordaTitulo}>{titulo}</span>
          </div>,
          document.body,
        )}
    </>
  );
}
