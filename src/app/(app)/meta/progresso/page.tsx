import type { Metadata } from "next";
import { AjustePendente } from "@/components/telas/meta/AjustePendente";
import { CabecalhoDaMeta } from "@/components/telas/meta/CabecalhoDaMeta";
import { GraficoDePeso } from "@/components/telas/meta/GraficoDePeso";
import { MedidasDoCorpo } from "@/components/telas/meta/MedidasDoCorpo";
import { MetasDoProgresso } from "@/components/telas/meta/MetasDoProgresso";
import { PesagensRecentes } from "@/components/telas/meta/PesagensRecentes";
import { RegistrarPesagem } from "@/components/telas/meta/RegistrarPesagem";
import { RegrasDoAjuste } from "@/components/telas/meta/RegrasDoAjuste";
import s from "@/components/telas/meta/Meta.module.css";
import p from "@/components/telas/meta/Progresso.module.css";
import { Vidro } from "@/components/ui/Vidro";
import { perfilDaApi, pesagemDaApi } from "@/lib/meta/adaptadores";
import { formatarData, formatarKg } from "@/lib/meta/formato";
import { descricaoDoGrafico, geometriaDoGrafico, textoDaTendencia } from "@/lib/meta/grafico";
import { faixaPlanejadaMeta2 } from "@/lib/meta/peso";
import { difDias, hojeLocal } from "@/lib/tempo";
import { exigirMetaNaPagina } from "@/server/meta/pagina";
import { exigirUsuario } from "@/server/sessao";
import { obterProgresso } from "@/server/servicos/meta-progresso";

export const metadata: Metadata = { title: "Meta · Progresso" };

/** Meta, aba Progresso: metas, gráfico de peso, pesagem, ajuste de calorias e medidas. */
export default async function PaginaMetaProgresso() {
  const usuario = await exigirUsuario();
  await exigirMetaNaPagina(usuario.id);
  const agora = new Date();
  const progresso = await obterProgresso(usuario.id, agora);
  const hoje = hojeLocal(agora);
  const { perfil, pesagens, meta_ativa: ativa } = progresso;

  const lib = pesagens.map(pesagemDaApi);
  const regras = perfilDaApi(perfil);
  const atual = pesagens.at(-1) ?? null;
  const pendente = progresso.ajustes.find((a) => a.status === "pendente") ?? null;
  const decididos = progresso.ajustes.filter((a) => a.status !== "pendente").slice(0, 5);

  const semanasAteMeta1 = difDias(perfil.data_inicial, perfil.meta1_data) / 7;
  const ritmoAlvo = (perfil.meta1_kg - perfil.peso_inicial_kg) / semanasAteMeta1;
  const faixa = faixaPlanejadaMeta2(perfil.meta1_data);
  const tendencia = textoDaTendencia({
    pesagens: lib,
    pesoAtual: atual?.peso_kg ?? null,
    metaAtiva: { meta: ativa.meta, alvoKg: ativa.alvo_kg },
    hoje,
  });

  return (
    <>
      <CabecalhoDaMeta sobre="Pesagem semanal · terça, em jejum" titulo="Progresso" />
      <div className={s.meta}>
        {pendente && <AjustePendente ajuste={pendente} perfil={perfil} />}
        <MetasDoProgresso atual={atual} perfil={perfil} metaAtiva={ativa} />

        <div className={s.colunas}>
          <div className={s.pilha}>
            <Vidro as="section" className={p.cartao} aria-labelledby="evolucao">
              <div className={p.cabecaCartao}>
                <h2 id="evolucao" className={p.titulo}>
                  Evolução
                </h2>
                <span className={p.apoio}>ritmo alvo {formatarKg(ritmoAlvo)} kg/sem</span>
              </div>
              <GraficoDePeso
                geometria={geometriaDoGrafico(lib, regras, hoje)}
                titulo="Gráfico de peso"
                descricao={descricaoDoGrafico(lib, regras)}
              />
              <p className={p.apoio}>{tendencia}</p>
              <p className={p.apoio}>
                Pontilhado cinza: trajetória planejada. Ponto azul com miolo branco: pesagem
                oficial. Ponto pequeno: peso do dia. Meta 2 planejada entre{" "}
                {formatarData(faixa.de, true)} e {formatarData(faixa.ate, true)}.
              </p>
            </Vidro>
            <PesagensRecentes pesagens={pesagens} />
          </div>
          <div className={s.pilha}>
            <RegistrarPesagem hoje={hoje} />
            <RegrasDoAjuste perfil={perfil} decididos={decididos} />
            <MedidasDoCorpo medidas={progresso.medidas} hoje={hoje} />
          </div>
        </div>
      </div>
    </>
  );
}
