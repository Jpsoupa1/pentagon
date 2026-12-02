"use client";

import { createContext, use, type ReactNode } from "react";
import s from "./Shell.module.css";
import { useImersao, type Imersao } from "./useImersao";

const ContextoImersao = createContext<Imersao | null>(null);

/** O estado do modo imersão para a navegação (barra lateral, doca, barra de abas e botão). */
export function useCasca(): Imersao {
  const imersao = use(ContextoImersao);
  if (!imersao) throw new Error("useCasca precisa estar dentro de <Casca>.");
  return imersao;
}

/**
 * A grade do app. Guarda o modo imersão e o expõe em atributos, para o CSS decidir o que aparece:
 * data-imersao (escolha da pessoa), data-escondida (barra de abas fora da vista ao rolar) e
 * data-pronto (só depois do primeiro quadro; antes disso nada anima).
 */
export function Casca({ children }: { children: ReactNode }) {
  const imersao = useImersao();
  return (
    <ContextoImersao value={imersao}>
      <div
        className={s.app}
        data-imersao={imersao.ligada || undefined}
        data-escondida={imersao.escondida || undefined}
        data-pronto={imersao.pronto || undefined}
      >
        {children}
        {/* Sem role="status": várias telas já têm o próprio status e os testes o procuram por papel. */}
        <div aria-live="polite" className="sr-only">
          {imersao.anuncio}
        </div>
        {imersao.aviso && (
          <p className={s.aviso} aria-hidden>
            Menu recolhido. Toque no Pentagon para abrir
          </p>
        )}
      </div>
    </ContextoImersao>
  );
}
