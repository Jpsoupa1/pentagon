import type { Metadata } from "next";
import { AcervoCards } from "@/components/telas/cards/AcervoCards";
import { Icone } from "@/components/shell/icones";
import { BotaoLink } from "@/components/ui/Botao";
import { CabecalhoPagina } from "@/components/ui/Pagina";

export const metadata: Metadata = { title: "Acervo de cards" };

export default function Acervo() {
  return (
    <>
      <CabecalhoPagina
        sobre="Cards"
        titulo="Acervo"
        botoes={
          <BotaoLink href="/cards/importar" variante="iconePlano" aria-label="Importar cards">
            <Icone nome="importar" tamanho={21} />
          </BotaoLink>
        }
      />
      <AcervoCards />
    </>
  );
}
