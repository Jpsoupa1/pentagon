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
import { Cartao, CartaoCabeca } from "@/components/ui/Cartao";
import uiS from "@/components/ui/ui.module.css";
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
import Link from "next/link";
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
      <CabecalhoPagina titulo="Ajustes" sobre={usuario.email ?? undefined} />
      <div className={layout.duas}>
        <Preferencias
          inicial={{
            tema: aparenciaDe(ajustes).tema,
            corDestaque: aparenciaDe(ajustes).destaque,
            movimentoFundo: ajustes.movimentoFundo,
            notifMeta: ajustes.notifMeta,
            notifProvas3d: ajustes.notifProvas3d,
            silencioAula: ajustes.silencioAula,
            assistenteAtalho: ajustes.assistenteAtalho,
            assistenteMostrarFeito: ajustes.assistenteMostrarFeito,
          }}
        />
        <Cartao>
          <CartaoCabeca titulo="Rotina" />
          <FormAjustes
            inicial={{
              avisoMin: ajustes.avisoMin,
              periodoInicio: ajustes.periodoInicio,
              periodoFim: ajustes.periodoFim,
              limiteCards: ajustes.limiteCards,
            }}
          />
        </Cartao>
        {dono && (
          <Cartao>
            <CartaoCabeca titulo="Blocos de estudo" />
            <BlocosDeEstudo
              inicial={{
                blocosPlano: ajustes.blocosPlano,
                perguntaFolga: ajustes.perguntaFolga,
                avisoBlocosMin: ajustes.avisoBlocosMin,
              }}
            />
          </Cartao>
        )}
        {usaMeta && (
          <Cartao id="plano-da-meta">
            <CartaoCabeca titulo="Plano da Meta" />
            <ImportarPlano modo="trocar" />
          </Cartao>
        )}
        <Cartao>
          <CartaoCabeca titulo="Feriados" />
          <Feriados feriados={feriados} anos={[ano, ano + 1]} />
        </Cartao>
        <Cartao>
          <CartaoCabeca titulo="Avisos" />
          <div className={layout.pilha}>
            <AtivarAvisos chavePublica={chavePublicaVapid()} />
            <AreasNoFeed inicial={ajustes.areasNoFeed} />
          </div>
        </Cartao>
        <Cartao>
          <CartaoCabeca titulo="Calendário do iPhone" />
          <FeedCalendario token={token?.token ?? null} host={host} />
        </Cartao>
        <Cartao>
          <CartaoCabeca titulo="Assistente de voz" />
          <p className={layout.meta} style={{ marginBottom: 6 }}>
            Consumo deste mês: <strong>US$ {consumo.dolares.toFixed(2)}</strong> de US${" "}
            {CREDITOS_MENSAIS_USD} ({consumo.percentual.toFixed(1).replace(".", ",")}%)
          </p>
          <p className={layout.meta} style={{ marginBottom: 14 }}>
            {consumo.pedidos} {consumo.pedidos === 1 ? "pedido" : "pedidos"} ·{" "}
            {consumo.tokens.toLocaleString("pt-BR")} tokens. Os créditos renovam a cada ciclo e não
            acumulam.
          </p>
          <Link href="/voz" className={uiS.botao + " " + uiS.secundario}>
            Abrir o assistente
          </Link>
        </Cartao>
        <div className={layout.pilha}>
          <Cartao>
            <CartaoCabeca titulo="Seus dados" />
            <p className={layout.meta} style={{ marginBottom: 14 }}>
              Baixe tudo o que está no Pentagon (agenda, disciplinas, provas, estudos e lembretes)
              num arquivo JSON.
            </p>
            <a href="/api/exportar" download className={uiS.botao + " " + uiS.secundario}>
              Exportar dados em JSON
            </a>
          </Cartao>
          <Cartao>
            <CartaoCabeca titulo="Conta" />
            <p className={layout.meta} style={{ marginBottom: 14 }}>
              Conectado como {usuario.name ?? usuario.email} pelo GitHub.
            </p>
            <BotaoSair
              sair={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            />
          </Cartao>
        </div>
      </div>
    </>
  );
}
