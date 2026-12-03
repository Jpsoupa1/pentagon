import type { ReactNode } from "react";
import { BordaDeRolagem } from "./BordaDeRolagem";
import { classesVidro } from "./Vidro";
import s from "./Pagina.module.css";

/**
 * Topo da tela: o grupo de botões de vidro numa linha própria à direita, depois o sobretítulo
 * (a data) e o Large title.
 * Ao rolar, o título compacto e a faixa de desfoque entram pelo BordaDeRolagem.
 * `acoes` é o espaço livre das telas antigas; `botoes` é o grupo de vidro do Pentagon Glass.
 */
export function CabecalhoPagina({
  titulo,
  sobre,
  acoes,
  botoes,
}: {
  titulo: string;
  sobre?: ReactNode;
  acoes?: ReactNode;
  /** Botões de ícone (Botao variante="iconePlano"), de 44 px, numa cápsula de vidro acima do título. */
  botoes?: ReactNode;
}) {
  return (
    <header className={s.cabecalho}>
      {botoes && (
        <div className={s.linhaBotoes}>
          <GrupoBotoes>{botoes}</GrupoBotoes>
        </div>
      )}
      <div className={s.textos}>
        {sobre && <p className={s.sobre}>{sobre}</p>}
        <h1 className={s.titulo}>{titulo}</h1>
        <BordaDeRolagem titulo={titulo} />
      </div>
      {acoes && <div className={s.acoes}>{acoes}</div>}
    </header>
  );
}

/** Cápsula de vidro com botões de 44 px. Dentro dela só botão sem fundo: nunca vidro sobre vidro. */
export function GrupoBotoes({ children }: { children: ReactNode }) {
  return (
    <div role="group" className={classesVidro("regular", { extra: s.grupo })}>
      {children}
    </div>
  );
}

export { s as layout };
