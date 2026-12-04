import type { ReactNode } from "react";
import { RodapeSecao } from "../../ui/Lista";
import s from "./Ajustes.module.css";

/** Seção de Ajustes: título em Footnote 600, a célula ou lista no `children` e a regra em rodapé. */
export function SecaoAjustes({
  id,
  titulo,
  rodape,
  children,
}: {
  /** Prefixo do id do título. */
  id: string;
  titulo: string;
  rodape?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={s.secao} aria-labelledby={`${id}-titulo`}>
      <h2 className={s.titulo} id={`${id}-titulo`}>
        {titulo}
      </h2>
      {children}
      {rodape && <RodapeSecao>{rodape}</RodapeSecao>}
    </section>
  );
}
