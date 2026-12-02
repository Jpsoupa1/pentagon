"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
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
import { useNovoItem } from "./NovoItemProvider";
import s from "./Shell.module.css";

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
  return (
    <nav className={classesVidro("regular", { extra: s.lateral })} aria-label="Principal">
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
    </nav>
  );
}

/**
 * Abaixo de 900 px: pílula de vidro flutuante com os destinos fixos, o "Mais" (folha espessa com o
 * resto do menu) e o microfone. O destino atual abre com o nome; os outros ficam só no ícone.
 */
export function PilulaFlutuante({ dono, podeMeta, contadores }: Props) {
  const pathname = usePathname();
  const { abrir } = useNovoItem();
  const [maisAberto, setMaisAberto] = useState(false);
  const resto = restoDoMenu(dono, podeMeta);
  const maisAtivo = resto.some((i) => ativo(pathname, i.href));
  const fechar = () => setMaisAberto(false);
  return (
    <>
      <nav className={classesVidro("regular", { extra: s.pilula })} aria-label="Principal">
        {destinosDaPilula(dono, podeMeta).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            prefetch={item.emBreve ? false : undefined}
            className={`${s.destino} toque`}
            aria-current={ativo(pathname, item.href) ? "page" : undefined}
          >
            <Icone nome={item.icone} />
            <span className={s.destinoRotulo}>{item.curto}</span>
          </Link>
        ))}
        <button
          type="button"
          className={`${s.destino} toque`}
          aria-haspopup="dialog"
          aria-expanded={maisAberto}
          data-atual={maisAtivo || undefined}
          onClick={() => setMaisAberto(true)}
        >
          <Icone nome="reticencias" />
          <span className={s.destinoRotulo}>Mais</span>
        </button>
        <Link
          href={HREF_ASSISTENTE}
          className={`${s.microfone} toque`}
          aria-label="Assistente de voz"
        >
          <Icone nome="microfone" tamanho={20} />
        </Link>
      </nav>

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
        </ul>
      </FolhaInferior>
    </>
  );
}
