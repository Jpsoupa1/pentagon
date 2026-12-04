"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  aoRolar,
  criarArmazem,
  CONSULTA_LARGA,
  ehAparelhoApple,
  ehAtalhoDeImersao,
  ehCampoDeTexto,
  type Rastro,
} from "./imersao";

const armazem = criarArmazem();
const DURACAO_AVISO_MS = 3000;

type Foco = "logo" | "origem";

/**
 * Estado do modo imersão da casca.
 * - `ligada`: escolha da pessoa, guardada no aparelho. Lida depois da hidratação: o servidor sempre
 *   renderiza o menu normal.
 * - `escondida`: só abaixo de 900 px e só com a imersão desligada, a barra de abas some ao rolar.
 *   Não é salva e volta sozinha ao trocar de página.
 * - `pronto`: vira verdadeiro depois do primeiro quadro; antes disso nada anima, então abrir o app
 *   já em imersão não faz o menu deslizar.
 */
export function useImersao() {
  const pathname = usePathname();
  const ligada = useSyncExternalStore(armazem.assinar, armazem.ler, () => false);
  const [pronto, setPronto] = useState(false);
  const [escondidaEm, setEscondidaEm] = useState<string | null>(null);
  const [anuncio, setAnuncio] = useState("");
  const [aviso, setAviso] = useState(false);
  const rastro = useRef<Rastro>({ escondida: false, ancora: 0 });
  const origem = useRef<HTMLElement | null>(null);
  const focoPendente = useRef<Foco | null>(null);
  const temporizadorAviso = useRef<ReturnType<typeof setTimeout>>(undefined);
  const escondida = escondidaEm === pathname;

  useEffect(() => {
    let quadro = requestAnimationFrame(() => {
      quadro = requestAnimationFrame(() => setPronto(true));
    });
    return () => cancelAnimationFrame(quadro);
  }, []);

  useEffect(() => () => clearTimeout(temporizadorAviso.current), []);

  const mostrar = useCallback(() => {
    rastro.current = { escondida: false, ancora: window.scrollY };
    setEscondidaEm(null);
  }, []);

  const ligar = useCallback((de?: HTMLElement | null) => {
    origem.current = de ?? (document.activeElement as HTMLElement | null);
    focoPendente.current = "logo";
    armazem.definir(true);
    setAnuncio("Menu recolhido");
    if (!armazem.jaViuAviso()) {
      armazem.marcarAvisoVisto();
      setAviso(true);
      clearTimeout(temporizadorAviso.current);
      temporizadorAviso.current = setTimeout(() => setAviso(false), DURACAO_AVISO_MS);
    }
  }, []);

  const desligar = useCallback(() => {
    focoPendente.current = "origem";
    armazem.definir(false);
    setAnuncio("Menu aberto");
    mostrar();
  }, [mostrar]);

  const alternar = useCallback(
    (de?: HTMLElement | null) => (armazem.ler() ? desligar() : ligar(de)),
    [ligar, desligar],
  );

  // Foco depois da troca: ao ligar vai ao logo (da doca ou do botão); ao desligar, a quem ligou.
  useEffect(() => {
    const foco = focoPendente.current;
    focoPendente.current = null;
    if (!foco) return;
    const quadro = requestAnimationFrame(() => {
      const larga = window.matchMedia(CONSULTA_LARGA).matches;
      const logo = document.querySelector<HTMLElement>(
        `[data-imersao-logo="${larga ? "doca" : "botao"}"]`,
      );
      // Quem ligou pode ter sumido (recarregou a página): cai no botão de origem do tamanho atual.
      const quem = origem.current?.isConnected
        ? origem.current
        : document.querySelector<HTMLElement>(
            `[data-imersao-origem="${larga ? "lateral" : "mais"}"]`,
          );
      const alvo = foco === "logo" ? logo : quem;
      alvo?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(quadro);
  }, [ligada]);

  // Barra de abas: some ao rolar para baixo, volta ao rolar para cima. Um listener passivo e um
  // quadro por vez; o estado só muda na virada, nunca a cada pixel.
  useEffect(() => {
    if (ligada) return;
    const larga = window.matchMedia(CONSULTA_LARGA);
    rastro.current = { escondida: false, ancora: window.scrollY };
    let agendado = false;
    const passo = () => {
      agendado = false;
      if (larga.matches) return;
      const y = window.scrollY;
      // Com folha ou sheet aberto a barra fica onde está; só acompanha a âncora.
      if (document.querySelector("dialog[open]")) {
        rastro.current = { ...rastro.current, ancora: y };
        return;
      }
      const maximo = document.documentElement.scrollHeight - window.innerHeight;
      const antes = rastro.current.escondida;
      rastro.current = aoRolar(rastro.current, y, maximo);
      if (rastro.current.escondida !== antes) {
        setEscondidaEm(rastro.current.escondida ? pathname : null);
      }
    };
    const aoRolarJanela = () => {
      if (agendado) return;
      agendado = true;
      requestAnimationFrame(passo);
    };
    window.addEventListener("scroll", aoRolarJanela, { passive: true });
    return () => window.removeEventListener("scroll", aoRolarJanela);
  }, [ligada, pathname]);

  // Atalho ⌘ \ (Ctrl \ fora da Apple): só a partir de 900 px, nunca digitando nem com folha aberta.
  useEffect(() => {
    const larga = window.matchMedia(CONSULTA_LARGA);
    const apple = ehAparelhoApple(navigator.platform || navigator.userAgent);
    const aoTeclar = (e: KeyboardEvent) => {
      if (!larga.matches || !ehAtalhoDeImersao(e, apple)) return;
      if (ehCampoDeTexto(document.activeElement)) return;
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      alternar(document.querySelector<HTMLElement>('[data-imersao-origem="lateral"]'));
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [alternar]);

  return { ligada, escondida, pronto, anuncio, aviso, ligar, desligar, alternar, mostrar };
}

export type Imersao = ReturnType<typeof useImersao>;

/** Para mostrar o atalho certo ("⌘" ou "Ctrl") sem divergir do HTML do servidor. */
export function useAtalhoApple() {
  return useSyncExternalStore(
    () => () => {},
    () => ehAparelhoApple(navigator.platform || navigator.userAgent),
    () => false,
  );
}
