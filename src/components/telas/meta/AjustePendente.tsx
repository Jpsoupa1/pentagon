"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviar } from "@/lib/cliente/api";
import { ajusteDaApi, perfilDaApi } from "@/lib/meta/adaptadores";
import { formatarKcal, formatarKg } from "@/lib/meta/formato";
import { aplicarAjuste } from "@/lib/meta/peso";
import { metaDoDia } from "@/lib/meta/totais";
import type { AjusteApi, PerfilApi } from "@/lib/meta-api";
import { Icone } from "../../shell/icones";
import { Botao } from "../../ui/Botao";
import { Vidro } from "../../ui/Vidro";
import s from "./Progresso.module.css";

/**
 * Sugestão de ajuste de calorias esperando decisão, no topo da Hoje e do Progresso.
 * Aplicar muda a meta do dia; dispensar só guarda a decisão (a regra espera 14 dias e novas pesagens).
 */
export function AjustePendente({ ajuste, perfil }: { ajuste: AjusteApi; perfil: PerfilApi }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const p = perfilDaApi(perfil);
  const depois = metaDoDia({ ...p, ...aplicarAjuste(p, ajusteDaApi(ajuste)) });
  const somar = ajuste.tipo === "somar";

  async function decidir(acao: "aplicar" | "dispensar") {
    setOcupado(true);
    setErro(null);
    const r = await enviar("POST", `/api/meta/ajustes/${ajuste.id}`, { acao }, { semFila: true });
    setOcupado(false);
    if (!r.ok) {
      setErro(r.erro);
      // Já decidido em outra tela: a sugestão some ao atualizar.
      router.refresh();
      return;
    }
    router.refresh();
  }

  return (
    <Vidro as="section" className={s.ajuste} aria-labelledby={`ajuste-${ajuste.id}`}>
      <span className={`${s.ajusteIcone} ${somar ? s.somar : s.tirar}`}>
        <Icone nome={somar ? "mais" : "menos"} tamanho={18} strokeWidth={2.4} />
      </span>
      <div className={s.ajusteCorpo}>
        <h2 id={`ajuste-${ajuste.id}`} className={s.ajusteTitulo}>
          Sugestão: {somar ? "somar" : "tirar"} {formatarKcal(ajuste.kcal)} kcal por dia
        </h2>
        <p className={s.ajusteTexto}>
          {somar
            ? `Você ganhou menos de ${formatarKg(perfil.limiar_baixo)} kg por semana nas duas últimas semanas.`
            : `Você ganhou mais de ${formatarKg(perfil.limiar_alto)} kg na última semana.`}{" "}
          Aplicar leva a meta do dia a {formatarKcal(depois.kcal)} kcal e {depois.carboG} g de
          carboidrato.
        </p>
        <div className={s.ajusteAcoes}>
          <Botao pequeno onClick={() => decidir("aplicar")} disabled={ocupado}>
            Aplicar
          </Botao>
          <Botao
            pequeno
            variante="secundario"
            onClick={() => decidir("dispensar")}
            disabled={ocupado}
          >
            Dispensar
          </Botao>
        </div>
        {erro && (
          <p role="alert" className={s.erro}>
            {erro}
          </p>
        )}
      </div>
    </Vidro>
  );
}
