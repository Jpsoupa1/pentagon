import type { ReactNode } from "react";
import { Icone } from "../../shell/icones";
import { BotaoLink } from "../../ui/Botao";
import { CabecalhoPagina } from "../../ui/Pagina";
import { AbasDaMeta } from "./AbasDaMeta";

/**
 * Cabeçalho de toda página da Meta: o sobretítulo e o título mudam de aba para aba (por isso é a
 * página que o monta), o grupo de vidro leva ao histórico e ao plano, e as quatro abas vêm abaixo.
 * Quem cria uma aba nova usa este componente. `botoesExtras` entra no mesmo grupo de vidro (o
 * Concluir do Treino, por exemplo).
 */
export function CabecalhoDaMeta({
  sobre,
  titulo,
  botoesExtras,
}: {
  sobre: ReactNode;
  titulo: string;
  botoesExtras?: ReactNode;
}) {
  return (
    <>
      <CabecalhoPagina
        sobre={sobre}
        titulo={titulo}
        botoes={
          <>
            <BotaoLink variante="iconePlano" href="/meta/progresso" aria-label="Histórico">
              <Icone nome="historico" tamanho={21} />
            </BotaoLink>
            <BotaoLink
              variante="iconePlano"
              href="/ajustes#plano-da-meta"
              aria-label="Mais opções: trocar o plano"
            >
              <Icone nome="reticencias" tamanho={21} />
            </BotaoLink>
            {botoesExtras}
          </>
        }
      />
      <AbasDaMeta />
    </>
  );
}
