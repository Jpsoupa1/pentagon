import { CabecalhoPagina } from "@/components/ui/Pagina";
import { Vidro } from "@/components/ui/Vidro";
import s from "@/components/telas/meta/Meta.module.css";

/** Enquanto a aba carrega: o título já aparece e o conteúdo é vidro que pulsa. */
export default function CarregandoMeta() {
  return (
    <div className={s.esqueleto} role="status" aria-label="Carregando a Meta">
      <CabecalhoPagina sobre="Meta" titulo="Meta" />
      <Vidro className={s.bloco} style={{ height: 48 }} />
      <Vidro className={s.bloco} style={{ height: 140 }} />
      <Vidro className={s.bloco} style={{ height: 220 }} />
      <Vidro className={s.bloco} style={{ height: 96 }} />
    </div>
  );
}
