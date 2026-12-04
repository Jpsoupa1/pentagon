import { CabecalhoPagina } from "@/components/ui/Pagina";
import s from "@/components/telas/meta/Meta.module.css";

/** Enquanto a aba carrega: o título já aparece e o conteúdo são células que pulsam. */
export default function CarregandoMeta() {
  return (
    <div className={s.esqueleto} role="status" aria-label="Carregando a Meta">
      <CabecalhoPagina sobre="Meta" titulo="Meta" />
      <div className={s.bloco} style={{ height: 44 }} />
      <div className={s.bloco} style={{ height: 140 }} />
      <div className={s.bloco} style={{ height: 220 }} />
      <div className={s.bloco} style={{ height: 96 }} />
    </div>
  );
}
