"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { FolhaInferior } from "../ui/FolhaInferior";
import { LogoSelo } from "../ui/Logo";
import { classesVidro } from "../ui/Vidro";
import { Icone } from "./icones";
import {
  ativo,
  destinosDaPilula,
  HREF_ASSISTENTE,
  itensDaLateral,
  restoDoMenu,
  type Contadores,
  type ItemNav,
} from "./navegacao";
import { useCasca } from "./Casca";
import { useNovoItem } from "./NovoItemProvider";
import s from "./Shell.module.css";
import { useAtalhoApple } from "./useImersao";

type Props = {
  /** Calculado no servidor: quem não é dono não vê Meta nem Plano. */
  dono: boolean;
  /** Calculado no servidor: a Meta só abre com OWNER_EMAILS definido e a conta dentro dele. */
  podeMeta: boolean;
  contadores: Contadores;
};

const contagemDe = (item: ItemNav, contadores: Contadores) =>
  item.contador ? contadores[item.contador] : 0;

/** A partir de 900 px: barra lateral de vidro com o menu inteiro e o assistente no rodapé. */
export function BarraLateral({ dono, podeMeta, contadores }: Props) {
  const pathname = usePathname();
  const { abrir } = useNovoItem();
  const { ligada, ligar } = useCasca();
  const apple = useAtalhoApple();
  return (
    <div className={s.vao} id="vao-menu">
      <nav
        className={classesVidro("regular", { extra: s.lateral })}
        aria-label="Principal"
        inert={ligada}
        aria-hidden={ligada || undefined}
      >
        <Link href="/" className={s.lateralLogo} aria-label="Pentagon, ir para Hoje">
          <LogoSelo comNome />
        </Link>
        <button type="button" className={`${s.lateralNovo} toque`} onClick={() => abrir()}>
          <Icone nome="mais" tamanho={18} /> Novo item
        </button>
        <ul className={s.lateralLista}>
          {itensDaLateral(dono, podeMeta).map((item) => {
            const n = contagemDe(item, contadores);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={item.emBreve ? false : undefined}
                  className={s.lateralItem}
                  aria-current={ativo(pathname, item.href) ? "page" : undefined}
                >
                  <Icone nome={item.icone} tamanho={20} />
                  <span>{item.rotulo}</span>
                  {n > 0 && <span className={s.contador}>{n}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
        <Link href={HREF_ASSISTENTE} className={`${s.lateralAssistente} toque`}>
          <Icone nome="microfone" tamanho={18} />
          Falar com o assistente
        </Link>
        <button
          type="button"
          className={`${s.lateralImersao} toque`}
          data-imersao-origem="lateral"
          aria-keyshortcuts={apple ? "Meta+\\" : "Control+\\"}
          onClick={(e) => ligar(e.currentTarget)}
        >
          <Icone nome="quatroCantos" tamanho={18} />
          Modo imersão
          <kbd className={s.atalho}>{apple ? "⌘ \\" : "Ctrl \\"}</kbd>
        </button>
      </nav>
    </div>
  );
}

/**
 * Abaixo de 900 px: barra de abas flutuante. A cápsula de vidro leva os destinos fixos e o "Mais"
 * (folha espessa com o resto do menu); o microfone é um círculo à parte, à direita. Toda aba mostra
 * o ícone e o nome, e a atual ganha a pílula de fundo.
 */
export function PilulaFlutuante({ dono, podeMeta, contadores }: Props) {
  const pathname = usePathname();
  const { abrir } = useNovoItem();
  const { ligada, escondida, ligar, desligar, mostrar } = useCasca();
  const [maisAberto, setMaisAberto] = useState(false);
  const botaoMais = useRef<HTMLButtonElement>(null);
  const resto = restoDoMenu(dono, podeMeta);
  const maisAtivo = resto.some((i) => ativo(pathname, i.href));
  const fechar = () => setMaisAberto(false);
  return (
    <>
      <div className={s.barra} id="barra-menu" inert={ligada || escondida} onFocus={mostrar}>
        <nav className={classesVidro("regular", { extra: s.pilula })} aria-label="Principal">
          {destinosDaPilula(dono, podeMeta).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={item.emBreve ? false : undefined}
              className={`${s.destino} toque`}
              aria-current={ativo(pathname, item.href) ? "page" : undefined}
            >
              <Icone nome={item.icone} tamanho={24} />
              <span className={s.destinoRotulo}>{item.curto}</span>
            </Link>
          ))}
          <button
            ref={botaoMais}
            data-imersao-origem="mais"
            type="button"
            className={`${s.destino} toque`}
            aria-haspopup="dialog"
            aria-expanded={maisAberto}
            data-atual={maisAtivo || undefined}
            onClick={() => setMaisAberto(true)}
          >
            <Icone nome="reticencias" tamanho={24} />
            <span className={s.destinoRotulo}>Mais</span>
          </button>
        </nav>
        <Link
          href={HREF_ASSISTENTE}
          className={`${s.microfone} toque`}
          aria-label="Assistente de voz"
        >
          <Icone nome="microfone" tamanho={24} />
        </Link>
      </div>

      <button
        type="button"
        className={classesVidro("regular", { extra: s.botaoPentagon })}
        data-imersao-logo="botao"
        aria-label="Mostrar o menu"
        aria-expanded={false}
        aria-controls="barra-menu"
        inert={!(ligada || escondida)}
        onClick={ligada ? desligar : mostrar}
      >
        <LogoSelo decorativo />
      </button>

      <FolhaInferior aberta={maisAberto} aoFechar={fechar} titulo="Mais">
        <button
          type="button"
          className={`${s.maisNovo} toque`}
          onClick={() => {
            fechar();
            abrir();
          }}
        >
          <Icone nome="mais" tamanho={18} /> Novo item
        </button>
        <ul className={s.mais}>
          {resto.map((item) => {
            const n = contagemDe(item, contadores);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={item.emBreve ? false : undefined}
                  className={`${s.maisItem} toque`}
                  data-area={item.area}
                  aria-current={ativo(pathname, item.href) ? "page" : undefined}
                  onClick={fechar}
                >
                  <span className={s.maisIcone}>
                    <Icone nome={item.icone} tamanho={20} />
                  </span>
                  <span className={s.maisRotulo}>{item.curto}</span>
                  {n > 0 && <span className={s.contador}>{n}</span>}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              className={`${s.maisItem} ${s.maisImersao} toque`}
              onClick={() => {
                fechar();
                ligar(botaoMais.current);
              }}
            >
              <span className={s.maisIcone}>
                <Icone nome="quatroCantos" tamanho={20} />
              </span>
              <span className={s.maisRotulo}>Modo imersão</span>
            </button>
          </li>
        </ul>
      </FolhaInferior>
    </>
  );
}
