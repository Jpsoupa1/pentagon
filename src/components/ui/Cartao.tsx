import type { ComponentProps, ReactNode } from "react";
import { classesVidro, type Espessura } from "./Vidro";
import s from "./ui.module.css";

type Props = ComponentProps<"section"> & {
  /** Material do cartão. Padrão: regular. */
  vidro?: Espessura;
  /** Sobe 3 px no hover e encolhe ao tocar: use só em cartão clicável. */
  interativo?: boolean;
};

export function Cartao({ vidro = "regular", interativo, className, ...resto }: Props) {
  const classe = classesVidro(vidro, {
    toque: interativo,
    eleva: interativo,
    extra: [s.cartao, className].filter(Boolean).join(" "),
  });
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

/** Rótulo de seção: 13 px, 600, caixa alta. */
export function Rotulo({ children, className, ...resto }: ComponentProps<"span">) {
  return (
    <span className={[s.rotulo, className].filter(Boolean).join(" ")} {...resto}>
      {children}
    </span>
  );
}
