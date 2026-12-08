import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import s from "./Lista.module.css";

/** Célula de conteúdo livre (texto, formulário). Para linhas de lista use ListaAgrupada. */
export function Celula({ className, ...resto }: ComponentProps<"section">) {
  return <section className={[s.celula, className].filter(Boolean).join(" ")} {...resto} />;
}

/** Várias linhas numa célula, separadas por um fio de 0,5 px que começa no texto. Os filhos são <Linha>. */
export function ListaAgrupada({ className, ...resto }: ComponentProps<"ul">) {
  return <ul className={[s.lista, className].filter(Boolean).join(" ")} {...resto} />;
}

type LinhaProps = {
  titulo: ReactNode;
  /** Com subtítulo a linha passa de 52 para 64 px. */
  subtitulo?: ReactNode;
  /** Ícone de 30 px à esquerda: o separador passa a começar depois dele. */
  icone?: ReactNode;
  /** Valor ou controle à direita (um Interruptor, um número). */
  fim?: ReactNode;
  /** Seta de navegação em --seta (3:1). */
  chevron?: boolean;
  /** Classe do <li>, para a tela trocar a altura mínima da linha com `--altura-linha`. */
  className?: string;
};

/**
 * Uma linha de ListaAgrupada (renderiza um <li>). Com `href` vira link, com `aoClicar` vira botão,
 * sem nenhum dos dois é só texto (o controle em `fim` cuida da interação).
 */
export function Linha({
  titulo,
  subtitulo,
  icone,
  fim,
  chevron,
  className,
  href,
  aoClicar,
}: LinhaProps & { href?: string; aoClicar?: () => void }) {
  const conteudo = (
    <>
      {icone && (
        <span className={s.icone} aria-hidden>
          {icone}
        </span>
      )}
      <span className={s.texto}>
        <span className={s.titulo}>{titulo}</span>
        {subtitulo && <span className={s.subtitulo}>{subtitulo}</span>}
      </span>
      {fim && <span className={s.fim}>{fim}</span>}
      {chevron && (
        <svg className={s.chevron} width="8" height="14" viewBox="0 0 8 14" aria-hidden>
          <path
            d="M1 1l6 6-6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </>
  );
  const classe = [s.linha, icone && s.comIcone, subtitulo && s.comSubtitulo, className]
    .filter(Boolean)
    .join(" ");
  return (
    <li className={classe}>
      {href ? (
        <Link href={href} className={s.corpo}>
          {conteudo}
        </Link>
      ) : aoClicar ? (
        <button type="button" className={s.corpo} onClick={aoClicar}>
          {conteudo}
        </button>
      ) : (
        <div className={s.corpo}>{conteudo}</div>
      )}
    </li>
  );
}

/** Title 2 (22, 700) com uma ação de texto opcional à direita (por exemplo "Agenda"). */
export function CabecalhoSecao({
  titulo,
  acao,
  nivel = 2,
}: {
  titulo: ReactNode;
  /** Link de texto em --tint-txt, 17 regular. */
  acao?: { rotulo: string; href: string };
  nivel?: 2 | 3;
}) {
  const H = nivel === 2 ? "h2" : "h3";
  return (
    <div className={s.cabecalho}>
      <H className={s.cabecalhoTitulo}>{titulo}</H>
      {acao && (
        <Link href={acao.href} className={s.cabecalhoAcao}>
          {acao.rotulo}
        </Link>
      )}
    </div>
  );
}

/** Footnote (13, --label-2) fora da célula, recuado 16 px: regras, avisos e explicações. */
export function RodapeSecao({ children, className, ...resto }: ComponentProps<"p">) {
  return (
    <p {...resto} className={[s.rodape, className].filter(Boolean).join(" ")}>
      {children}
    </p>
  );
}
