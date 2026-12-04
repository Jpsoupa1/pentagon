"use client";

import { usePathname } from "next/navigation";
import { ControleSegmentadoLinks } from "../../ui/ControleSegmentadoLinks";
import s from "./Meta.module.css";

const ABAS = [
  { href: "/meta", rotulo: "Hoje" },
  { href: "/meta/treino", rotulo: "Treino" },
  { href: "/meta/dieta", rotulo: "Dieta" },
  { href: "/meta/progresso", rotulo: "Progresso" },
];

/** As quatro abas da Meta. A atual é a de endereço mais específico que contém o caminho. */
export function AbasDaMeta() {
  const caminho = usePathname();
  const atual =
    [...ABAS].reverse().find((a) => caminho === a.href || caminho.startsWith(`${a.href}/`))?.href ??
    "/meta";
  return (
    <div className={s.abas}>
      <ControleSegmentadoLinks rotulo="Seções da Meta" atual={atual} opcoes={ABAS} />
    </div>
  );
}
