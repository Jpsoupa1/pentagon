import { formatarData, formatarKcal, formatarKg } from "@/lib/meta/formato";
import type { AjusteApi, PerfilApi } from "@/lib/meta-api";
import { hojeLocal } from "@/lib/tempo";
import { CabecalhoSecao, Linha, ListaAgrupada, RodapeSecao } from "../../ui/Lista";

/**
 * As duas regras do ajuste automático (com os limiares do perfil) no rodapé da seção, e o que já
 * foi decidido numa lista agrupada acima delas.
 */
export function RegrasDoAjuste({
  perfil,
  decididos,
}: {
  perfil: PerfilApi;
  decididos: AjusteApi[];
}) {
  return (
    <section aria-label="Ajuste automático">
      <CabecalhoSecao titulo="Ajuste automático" />
      {decididos.length > 0 && (
        <ListaAgrupada aria-label="Ajustes já decididos">
          {decididos.map((a) => (
            <Linha
              key={a.id}
              titulo={`${a.status === "aplicado" ? "Aplicado" : "Dispensado"}: ${a.tipo === "somar" ? "somar" : "tirar"} ${formatarKcal(a.kcal)} kcal`}
              fim={formatarData(a.decidido_em ? hojeLocal(new Date(a.decidido_em)) : a.data, true)}
            />
          ))}
        </ListaAgrupada>
      )}
      <RodapeSecao>
        Somar {formatarKcal(perfil.kcal_somar)} kcal se ganhar menos de{" "}
        {formatarKg(perfil.limiar_baixo)} kg por semana durante 2 semanas.
      </RodapeSecao>
      <RodapeSecao>
        Tirar {formatarKcal(perfil.kcal_tirar)} kcal se ganhar mais de{" "}
        {formatarKg(perfil.limiar_alto)} kg por semana.
      </RodapeSecao>
      <RodapeSecao>
        Só a pesagem oficial conta. Depois de aplicar ou dispensar, a regra espera 14 dias e novas
        pesagens.
      </RodapeSecao>
    </section>
  );
}
