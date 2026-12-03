import Link from "next/link";
import { estiloSeletor } from "./seletor";
import { classeSegmentado, SeletorSegmentado, type VarianteSegmentado } from "./segmentado";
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
  variante = "vidro",
}: {
  opcoes: Opcao[];
  /** `href` da opção ativa. */
  atual: string;
  rotulo: string;
  variante?: VarianteSegmentado;
}) {
  const indice = opcoes.findIndex((o) => o.href === atual);
  return (
    <nav
      className={classeSegmentado(variante)}
      style={estiloSeletor(indice, opcoes.length)}
      aria-label={rotulo}
    >
      <SeletorSegmentado indice={indice} total={opcoes.length} />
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
