import { formatarData, formatarKcal, formatarKg } from "@/lib/meta/formato";
import type { AjusteApi, PerfilApi } from "@/lib/meta-api";
import { hojeLocal } from "@/lib/tempo";
import { Icone } from "../../shell/icones";
import { Vidro } from "../../ui/Vidro";
import s from "./Progresso.module.css";

/** As duas regras do ajuste automático (com os limiares do perfil) e o que já foi decidido. */
export function RegrasDoAjuste({
  perfil,
  decididos,
}: {
  perfil: PerfilApi;
  decididos: AjusteApi[];
}) {
  return (
    <section className={s.secao} aria-labelledby="ajuste-automatico">
      <h2 id="ajuste-automatico" className={s.secaoTitulo}>
        Ajuste automático
      </h2>
      <ul className={s.regras}>
        <Vidro as="li" className={s.ajuste}>
          <span className={`${s.ajusteIcone} ${s.somar}`}>
            <Icone nome="mais" tamanho={18} strokeWidth={2.4} />
          </span>
          <span className={s.ajusteTexto}>
            <b style={{ color: "var(--ink)" }}>Somar {formatarKcal(perfil.kcal_somar)} kcal</b>
            <br />
            se ganhar menos de {formatarKg(perfil.limiar_baixo)} kg por semana durante 2 semanas.
          </span>
        </Vidro>
        <Vidro as="li" className={s.ajuste}>
          <span className={`${s.ajusteIcone} ${s.tirar}`}>
            <Icone nome="menos" tamanho={18} strokeWidth={2.4} />
          </span>
          <span className={s.ajusteTexto}>
            <b style={{ color: "var(--ink)" }}>Tirar {formatarKcal(perfil.kcal_tirar)} kcal</b>
            <br />
            se ganhar mais de {formatarKg(perfil.limiar_alto)} kg por semana.
          </span>
        </Vidro>
      </ul>
      <p className={s.apoio}>
        Só a pesagem oficial conta. Depois de aplicar ou dispensar, a regra espera 14 dias e novas
        pesagens.
      </p>
      {decididos.length > 0 && (
        <ul className={s.historico} aria-label="Ajustes já decididos">
          {decididos.map((a) => (
            <li key={a.id}>
              {formatarData(a.decidido_em ? hojeLocal(new Date(a.decidido_em)) : a.data, true)} ·{" "}
              {a.status === "aplicado" ? "Aplicado" : "Dispensado"}:{" "}
              {a.tipo === "somar" ? "somar" : "tirar"} {formatarKcal(a.kcal)} kcal
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
