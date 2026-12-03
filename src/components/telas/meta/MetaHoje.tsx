"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { perfilDaApi, refeicaoDoPlano } from "@/lib/meta/adaptadores";
import { AGUA_PASSO_ML, estadoInicial } from "@/lib/meta/estado-do-dia";
import { metaDoDia, totaisDoDia } from "@/lib/meta/totais";
import type { HojeApi } from "@/lib/meta-api";
import { hojeLocal } from "@/lib/tempo";
import { Botao } from "../../ui/Botao";
import { CabecalhoSecao, Celula, ListaAgrupada } from "../../ui/Lista";
import { AguaDoDia } from "./AguaDoDia";
import { AjustePendente } from "./AjustePendente";
import { AvisoAcademia } from "./AvisoAcademia";
import { CartaoTreinoDoDia } from "./CartaoTreinoDoDia";
import { PesoDoDia } from "./PesoDoDia";
import { RefeicoesDoDia } from "./RefeicoesDoDia";
import { ResumoDoDia } from "./ResumoDoDia";
import { SuplementosDoDia } from "./SuplementosDoDia";
import { useDiaDaMeta } from "./useDiaDaMeta";
import s from "./Meta.module.css";
import h from "./Hoje.module.css";

/**
 * Aba Hoje: o que muda a cada toque (refeições, água, suplementos, peso) passa por `useDiaDaMeta`,
 * que atualiza a tela na hora e volta atrás se a API recusar. O resto vem pronto do servidor.
 */
export function MetaHoje({ hoje }: { hoje: HojeApi }) {
  const router = useRouter();
  const { estado, executar, erro, limparErro } = useDiaDaMeta(hoje.data, estadoInicial(hoje));

  // Aba aberta de um dia para o outro: ao voltar a ela depois da meia-noite de São Paulo, recarrega
  // (a página manda `key={data}`, então o dia novo começa com o estado zerado).
  useEffect(() => {
    const conferir = () => {
      if (document.visibilityState === "visible" && hojeLocal() !== hoje.data) router.refresh();
    };
    document.addEventListener("visibilitychange", conferir);
    return () => document.removeEventListener("visibilitychange", conferir);
  }, [hoje.data, router]);

  const totais = totaisDoDia(hoje.refeicoes.map(refeicaoDoPlano), estado.feitas);
  const meta = metaDoDia(perfilDaApi(hoje.perfil));

  return (
    <div className={s.meta}>
      {hoje.ajuste_pendente && (
        <AjustePendente ajuste={hoje.ajuste_pendente} perfil={hoje.perfil} />
      )}
      {hoje.aviso_academia && <AvisoAcademia texto={hoje.aviso_academia} />}
      {erro && (
        <Celula className={s.aviso} role="alert">
          <div className={s.avisoTexto}>
            <p className={s.erro}>Não foi possível salvar: {erro} A alteração foi desfeita.</p>
            <div className={s.avisoAcoes}>
              <Botao pequeno variante="secundario" onClick={limparErro}>
                Fechar aviso
              </Botao>
            </div>
          </div>
        </Celula>
      )}

      <div className={s.colunas}>
        <div className={s.pilha}>
          <ResumoDoDia totais={totais} meta={meta} />
          <RefeicoesDoDia
            refeicoes={hoje.refeicoes}
            feitas={estado.feitas}
            aoAlternar={(id, feito) => executar({ tipo: "refeicao", id, feito })}
          />
        </div>
        <div className={s.pilha}>
          <CartaoTreinoDoDia
            data={hoje.data}
            treinoDoDia={hoje.treino_do_dia}
            treinos={hoje.treinos}
          />
          <section>
            <CabecalhoSecao titulo="Água e suplementos" />
            <div className={h.agua}>
              <AguaDoDia
                aguaMl={estado.aguaMl}
                metaMl={hoje.perfil.agua_ml}
                historico={estado.aguaHistorico}
                aoSomar={() => executar({ tipo: "agua_somar", ml: AGUA_PASSO_ML })}
                aoCorrigir={(ml) => executar({ tipo: "agua_corrigir", ml })}
                aoDesfazer={() => executar({ tipo: "agua_desfazer" })}
              />
              <div className={h.recuo} />
              <ListaAgrupada>
                <SuplementosDoDia
                  creatina={estado.creatina}
                  whey={estado.whey}
                  creatinaG={hoje.perfil.creatina_g}
                  aoAlternar={(qual, valor) => executar({ tipo: "suplemento", qual, valor })}
                />
                <PesoDoDia
                  pesoKg={estado.pesoKg}
                  aoSalvar={async (kg) => {
                    // O peso atual do cabeçalho sai do servidor: atualiza depois de gravar.
                    if (await executar({ tipo: "peso", kg })) router.refresh();
                  }}
                />
              </ListaAgrupada>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
