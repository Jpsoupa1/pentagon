"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { LogoSelo } from "../ui/Logo";
import { classesVidro } from "../ui/Vidro";
import { useCasca } from "./Casca";
import { Icone } from "./icones";
import { ativo, HREF_ASSISTENTE, itensDaLateral, type Contadores } from "./navegacao";
import s from "./Shell.module.css";

type Props = {
  dono: boolean;
  podeMeta: boolean;
  contadores: Contadores;
};

/**
 * A partir de 900 px, com o modo imersão ligado, o menu recolhe nesta cápsula de vidro à esquerda:
 * o logo do Pentagon (traz o menu de volta), os destinos e o microfone. A dica com o nome do destino
 * é decorativa (aria-hidden): quem fala com o leitor de tela é o aria-label.
 */
export function Doca({ dono, podeMeta, contadores }: Props) {
  const pathname = usePathname();
  const { ligada, desligar } = useCasca();
  const itens = itensDaLateral(dono, podeMeta);
  // A cascata de entrada começa no logo (0) e segue de cima para baixo.
  const ordem = (i: number) => ({ "--i": i }) as CSSProperties;
  return (
    <div className={classesVidro("regular", { extra: s.doca })}>
      <nav className={s.docaRolagem} aria-label="Menu recolhido" inert={!ligada}>
        <button
          type="button"
          className={`${s.docaBotao} ${s.docaLogo}`}
          data-imersao-logo="doca"
          aria-label="Mostrar o menu"
          aria-expanded={false}
          aria-controls="vao-menu"
          style={ordem(0)}
          onClick={desligar}
        >
          <LogoSelo decorativo />
          <span className={s.dica} aria-hidden>
            Mostrar o menu
          </span>
        </button>
        <span className={s.docaSeparador} aria-hidden />
        {itens.map((item, i) => {
          const n = item.contador ? contadores[item.contador] : 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={item.emBreve ? false : undefined}
              className={s.docaBotao}
              style={ordem(i + 1)}
              aria-current={ativo(pathname, item.href) ? "page" : undefined}
            >
              <Icone
                nome={item.icone}
                tamanho={20}
                {...(item.icone === "hoje" ? { "data-preenchivel": "" } : {})}
              />
              {n > 0 && (
                <span className={s.docaContador} aria-hidden>
                  {n}
                </span>
              )}
              {/* O nome vem do texto (não de aria-label) para não duplicar rótulos no DOM. */}
              <span className="sr-only">{n > 0 ? `${item.rotulo}, ${n}` : item.rotulo}</span>
              <span className={s.dica} aria-hidden>
                {item.rotulo}
              </span>
            </Link>
          );
        })}
        <span className={s.docaSeparador} aria-hidden />
        <Link
          href={HREF_ASSISTENTE}
          className={s.docaBotao}
          style={ordem(itens.length + 1)}
          aria-label="Assistente de voz"
        >
          <Icone nome="microfone" tamanho={20} />
          <span className={s.dica} aria-hidden>
            Assistente de voz
          </span>
        </Link>
      </nav>
    </div>
  );
}
