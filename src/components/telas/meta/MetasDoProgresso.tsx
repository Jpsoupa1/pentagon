import { formatarData, formatarKg } from "@/lib/meta/formato";
import type { MetaAtivaApi, PerfilApi, PesagemApi } from "@/lib/meta-api";
import { Vidro } from "../../ui/Vidro";
import s from "./Progresso.module.css";

/** Três tiles: peso atual, Meta 1 e Meta 2. O da meta que está valendo ganha contorno. */
export function MetasDoProgresso({
  atual,
  perfil,
  metaAtiva,
}: {
  atual: PesagemApi | null;
  perfil: PerfilApi;
  metaAtiva: MetaAtivaApi;
}) {
  return (
    <section className={s.tiles} aria-label="Peso atual e metas">
      <Vidro className={s.tile}>
        <span className={s.tileRotulo}>Atual</span>
        <b className={s.tileNumero}>{atual ? formatarKg(atual.peso_kg) : "sem peso"}</b>
        <span className={s.tileApoio}>kg{atual && ` · ${formatarData(atual.data)}`}</span>
      </Vidro>
      <Vidro className={`${s.tile} ${s.tileMeta1}`} data-ativa={metaAtiva.meta === 1}>
        <span className={s.tileRotulo}>Meta 1{metaAtiva.meta === 1 && " · ativa"}</span>
        <b className={s.tileNumero}>{formatarKg(perfil.meta1_kg)}</b>
        <span className={s.tileApoio}>kg · {formatarData(perfil.meta1_data)}</span>
      </Vidro>
      <Vidro className={`${s.tile} ${s.tileMeta2}`} data-ativa={metaAtiva.meta === 2}>
        <span className={s.tileRotulo}>Meta 2{metaAtiva.meta === 2 && " · ativa"}</span>
        <b className={s.tileNumero}>{formatarKg(perfil.meta2_kg)}</b>
        <span className={s.tileApoio}>kg · depois</span>
      </Vidro>
    </section>
  );
}
