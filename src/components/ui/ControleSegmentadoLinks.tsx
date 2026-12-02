import Link from "next/link";
import s from "./ui.module.css";

type Opcao = { href: string; rotulo: string };

/**
 * Controle segmentado que navega (Meta: Hoje, Treino, Dieta, Progresso).
 * Mesmo visual do ControleSegmentado, mas cada opção é um link; a atual leva aria-current="page".
 */
export function ControleSegmentadoLinks({
  opcoes,
  atual,
  rotulo,
}: {
  opcoes: Opcao[];
  /** `href` da opção ativa. */
  atual: string;
  rotulo: string;
}) {
  return (
    <nav className={s.segmentado} aria-label={rotulo}>
      {opcoes.map((o) => (
        <Link
          key={o.href}
          href={o.href}
          className={s.segmento}
          aria-current={o.href === atual ? "page" : undefined}
        >
          {o.rotulo}
        </Link>
      ))}
    </nav>
  );
}
