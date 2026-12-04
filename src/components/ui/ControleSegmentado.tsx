"use client";

import { useRef, type KeyboardEvent } from "react";
import { estiloSeletor } from "./seletor";
import { classeSegmentado, SeletorSegmentado, type VarianteSegmentado } from "./segmentado";
import s from "./ui.module.css";

type Opcao<T extends string> = { valor: T; rotulo: string };

/** Grupo de opções exclusivas (padrão ARIA radiogroup, setas trocam a opção). */
export function ControleSegmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
  variante = "vidro",
}: {
  opcoes: Opcao<T>[];
  valor: T;
  aoMudar: (v: T) => void;
  rotulo: string;
  variante?: VarianteSegmentado;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const indice = opcoes.findIndex((o) => o.valor === valor);
  function teclado(e: KeyboardEvent) {
    const passo =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!passo) return;
    e.preventDefault();
    const prox = (indice + passo + opcoes.length) % opcoes.length;
    aoMudar(opcoes[prox].valor);
    ref.current?.querySelectorAll<HTMLButtonElement>("button")[prox]?.focus();
  }
  return (
    <div
      ref={ref}
      className={classeSegmentado(variante)}
      style={estiloSeletor(indice, opcoes.length)}
      role="radiogroup"
      aria-label={rotulo}
      onKeyDown={teclado}
    >
      <SeletorSegmentado indice={indice} total={opcoes.length} />
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={o.valor === valor}
          tabIndex={o.valor === valor ? 0 : -1}
          className={s.segmento}
          onClick={() => aoMudar(o.valor)}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}
