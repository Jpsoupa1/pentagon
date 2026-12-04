import type { Metadata } from "next";
import { headers } from "next/headers";
import { AtivarAvisos } from "@/components/telas/AtivarAvisos";
import { FeedCalendario } from "@/components/telas/FeedCalendario";
import { AreasNoFeed, Feriados } from "@/components/telas/Feriados";
import { FormAjustes } from "@/components/telas/FormAjustes";
import { BlocosDeEstudo } from "@/components/telas/BlocosDeEstudo";
import { Preferencias } from "@/components/telas/Preferencias";
import { aparenciaDe } from "@/lib/aparencia";
import { BotaoSair } from "@/components/telas/BotaoSair";
import { ImportarPlano } from "@/components/telas/meta/ImportarPlano";
import { CelulaPerfil } from "@/components/telas/ajustes/CelulaPerfil";
import { SecaoAjustes } from "@/components/telas/ajustes/SecaoAjustes";
import { BotaoLink } from "@/components/ui/Botao";
import { Celula } from "@/components/ui/Lista";
import uiS from "@/components/ui/ui.module.css";
import a from "@/components/telas/ajustes/Ajustes.module.css";
import { CabecalhoPagina, layout } from "@/components/ui/Pagina";
import { signOut } from "@/server/auth";
import { exigirUsuario } from "@/server/sessao";
import { chavePublicaVapid } from "@/server/avisos/push";
import { obterAjustes } from "@/server/servicos/ajustes";
import { podeUsarMeta } from "@/server/servicos/meta";
import { ehDono } from "@/server/servicos/plano";
import { tokenAtivo } from "@/server/servicos/calendario";
import { consumoDoMes } from "@/server/assistente/consumo";
import { CREDITOS_MENSAIS_USD } from "@/lib/assistente";
import { listarFeriados } from "@/server/servicos/feriados";

export const metadata: Metadata = { title: "Ajustes" };

export default async function Ajustes() {
  const usuario = await exigirUsuario();
  const [ajustes, token, cabecalhos, feriados, dono, usaMeta] = await Promise.all([
    obterAjustes(usuario.id),
    tokenAtivo(usuario.id),
    headers(),
    listarFeriados(usuario.id),
    ehDono(usuario.id),
    podeUsarMeta(usuario.id),
  ]);
  const consumo = await consumoDoMes(usuario.id, ajustes.fuso);
  const ano = new Date().getFullYear();
  const host = cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host") ?? "localhost:3000";

  return (
    <>
      <CabecalhoPagina titulo="Ajustes" />
      <div className={layout.duas}>
        <CelulaPerfil
          nome={usuario.name ?? usuario.email ?? "Sem nome"}
          descricao={usuario.email ?? undefined}
        />
        <Preferencias
          inicial={{
            tema: aparenciaDe(ajustes).tema,
            corDestaque: aparenciaDe(ajustes).destaque,
            metaEstudoMin: ajustes.metaEstudoMin,
            notifMeta: ajustes.notifMeta,
            notifProvas3d: ajustes.notifProvas3d,
            silencioAula: ajustes.silencioAula,
            assistenteAtalho: ajustes.assistenteAtalho,
            assistenteMostrarFeito: ajustes.assistenteMostrarFeito,
          }}
        />
        <SecaoAjustes id="rotina" titulo="Rotina">
          <Celula>
            <FormAjustes
              inicial={{
                avisoMin: ajustes.avisoMin,
                periodoInicio: ajustes.periodoInicio,
                periodoFim: ajustes.periodoFim,
                limiteCards: ajustes.limiteCards,
              }}
            />
          </Celula>
        </SecaoAjustes>
        {dono && (
          <SecaoAjustes id="blocos" titulo="Blocos de estudo">
            <Celula>
              <BlocosDeEstudo
                inicial={{
                  blocosPlano: ajustes.blocosPlano,
                  perguntaFolga: ajustes.perguntaFolga,
                  avisoBlocosMin: ajustes.avisoBlocosMin,
                }}
              />
            </Celula>
          </SecaoAjustes>
        )}
        {usaMeta && (
          <div id="plano-da-meta">
            <SecaoAjustes id="plano" titulo="Plano da Meta">
              <Celula>
                <ImportarPlano modo="trocar" />
              </Celula>
            </SecaoAjustes>
          </div>
        )}
        <SecaoAjustes id="feriados" titulo="Feriados">
          <Celula>
            <Feriados feriados={feriados} anos={[ano, ano + 1]} />
          </Celula>
        </SecaoAjustes>
        <SecaoAjustes id="avisos" titulo="Avisos">
          <Celula className={a.pilha}>
            <AtivarAvisos chavePublica={chavePublicaVapid()} />
            <AreasNoFeed inicial={ajustes.areasNoFeed} />
          </Celula>
        </SecaoAjustes>
        <SecaoAjustes id="calendario" titulo="Calendário do iPhone">
          <Celula>
            <FeedCalendario token={token?.token ?? null} host={host} />
          </Celula>
        </SecaoAjustes>
        <SecaoAjustes
          id="voz"
          titulo="Assistente de voz"
          rodape={`${consumo.pedidos} ${consumo.pedidos === 1 ? "pedido" : "pedidos"} · ${consumo.tokens.toLocaleString("pt-BR")} tokens. Os créditos renovam a cada ciclo e não acumulam.`}
        >
          <Celula className={a.pilha}>
            <p>
              Consumo deste mês: <strong>US$ {consumo.dolares.toFixed(2)}</strong> de US${" "}
              {CREDITOS_MENSAIS_USD} ({consumo.percentual.toFixed(1).replace(".", ",")}%)
            </p>
            <div>
              <BotaoLink href="/voz">Abrir o assistente</BotaoLink>
            </div>
          </Celula>
        </SecaoAjustes>
        <SecaoAjustes
          id="dados"
          titulo="Seus dados"
          rodape="Baixe tudo o que está no Pentagon (agenda, disciplinas, provas, estudos e lembretes) num arquivo JSON."
        >
          <Celula>
            <a href="/api/exportar" download className={`${uiS.botao} ${uiS.secundario}`}>
              Exportar dados em JSON
            </a>
          </Celula>
        </SecaoAjustes>
        <SecaoAjustes id="conta" titulo="Conta">
          <Celula className={a.pilha}>
            <p className={a.nota}>Conectado como {usuario.name ?? usuario.email} pelo GitHub.</p>
            <div>
              <BotaoSair
                sair={async () => {
                  "use server";
                  await signOut({ redirectTo: "/login" });
                }}
              />
            </div>
          </Celula>
        </SecaoAjustes>
      </div>
    </>
  );
}
