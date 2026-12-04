import type { ComponentProps, ReactNode } from "react";
import s from "./ui.module.css";

type Props = ComponentProps<"section"> & {
  /** Sobe 3 px no hover e encolhe ao tocar: use só em cartão clicável. */
  interativo?: boolean;
};

/** Célula de conteúdo: fundo sólido --cell, raio 24, sem sombra, sem borda e sem vidro. */
export function Cartao({ interativo, className, ...resto }: Props) {
  const classe = [s.cartao, interativo && "toque eleva", className].filter(Boolean).join(" ");
  return <section className={classe} {...resto} />;
}

export function CartaoCabeca({
  titulo,
  acao,
  nivel = 2,
}: {
  titulo: ReactNode;
  acao?: ReactNode;
  nivel?: 2 | 3;
}) {
  const H = nivel === 2 ? "h2" : "h3";
  return (
    <div className={s.cartaoCabeca}>
      <H className={s.cartaoTitulo}>{titulo}</H>
      {acao && <div className={s.cartaoAcao}>{acao}</div>}
    </div>
  );
}

/** Rótulo de seção: 13 px, 600, em --label-2. */
export function Rotulo({ children, className, ...resto }: ComponentProps<"span">) {
  return (
    <span className={[s.rotulo, className].filter(Boolean).join(" ")} {...resto}>
      {children}
    </span>
  );
}
