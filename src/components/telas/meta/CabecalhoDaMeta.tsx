import type { ReactNode } from "react";
import { CabecalhoPagina } from "../../ui/Pagina";
import { AbasDaMeta } from "./AbasDaMeta";

/**
 * Cabeçalho de toda página da Meta: o rótulo e o título mudam de aba para aba (por isso é a página
 * que o monta) e as quatro abas vêm logo abaixo. Quem cria uma aba nova usa este componente.
 */
export function CabecalhoDaMeta({
  sobre,
  titulo,
  direita,
}: {
  sobre: ReactNode;
  titulo: string;
  /** Peça à direita do título (a Hoje mostra a pílula de peso). */
  direita?: ReactNode;
}) {
  return (
    <>
      <CabecalhoPagina sobre={sobre} titulo={titulo} acoes={direita} />
      <AbasDaMeta />
    </>
  );
}
