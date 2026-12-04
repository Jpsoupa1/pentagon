import { posicaoSeletor } from "./seletor";
import { classesVidro } from "./Vidro";
import s from "./ui.module.css";

/** vidro: cápsula de vidro (navegação). secundario: cápsula --fill sem vidro, para dentro de células e sheets. */
export type VarianteSegmentado = "vidro" | "secundario";

/** Peças comuns do ControleSegmentado (botões) e do ControleSegmentadoLinks. Sem "use client": servem aos dois. */
export function classeSegmentado(variante: VarianteSegmentado) {
  return variante === "vidro"
    ? classesVidro("regular", { extra: s.segmentado })
    : `${s.segmentado} ${s.segmentadoSecundario}`;
}

/** O seletor que desliza. Lê --n e --i da cápsula (ver estiloSeletor). */
export function SeletorSegmentado({ indice, total }: { indice: number; total: number }) {
  const { visivel } = posicaoSeletor(indice, total);
  return (
    <span
      className={[s.seletor, !visivel && s.seletorOculto].filter(Boolean).join(" ")}
      aria-hidden
    />
  );
}
