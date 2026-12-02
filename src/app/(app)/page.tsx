import type { Metadata } from "next";
import Link from "next/link";
import { CartaoAgora, type OcorrenciaCliente } from "@/components/telas/CartaoAgora";
import { ListaLembretes } from "@/components/telas/ListaLembretes";
import { ListaSessoes } from "@/components/telas/ListaSessoes";
import { CartaoMeta } from "@/components/telas/meta/CartaoMeta";
import { LinhaDaMeta } from "@/components/telas/meta/LinhaDaMeta";
import { ProximosHoje, type ItemProximo } from "@/components/telas/meta/ProximosHoje";
import { PlanoNoHoje } from "@/components/telas/plano/PlanoNoHoje";
import { CartaoCardsHoje } from "@/components/telas/cards/CartaoCardsHoje";
import { Icone } from "@/components/shell/icones";
import { BotaoLink } from "@/components/ui/Botao";
import { Cartao, CartaoCabeca } from "@/components/ui/Cartao";
import { Contagem } from "@/components/ui/Contagem";
import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { GraficoPentagono } from "@/components/ui/GraficoPentagono";
import { LinhaAgenda } from "@/components/ui/LinhaAgenda";
import { CabecalhoPagina, layout } from "@/components/ui/Pagina";
import {
  intercalarPorHorario,
  itensDaMetaNoDia,
  proximosDaLinha,
  type ItemMetaDoDia,
} from "@/lib/meta/linha-do-dia";
import {
  dataCurta,
  dataLonga,
  duracaoTexto,
  hmParaMin,
  horaLocal,
  partesLocais,
} from "@/lib/tempo";
import type { Ocorrencia } from "@/server/agenda/recorrencia";
import { alvoDeEdicao } from "@/lib/alvo";
import { tituloDaSessao } from "@/server/estudos/trilha";
import { exigirUsuario } from "@/server/sessao";
import { painelHoje } from "@/server/servicos/agenda";
import { resumoDaMetaParaHome } from "@/server/servicos/meta";

export const metadata: Metadata = { title: "Hoje" };

function paraCliente(o: Ocorrencia | null): OcorrenciaCliente | null {
  if (!o) return null;
  return {
    origem: o.origem,
    eventId: o.eventId,
    dataOriginal: o.dataOriginal,
    titulo: o.titulo,
    areaId: o.areaId,
    local: o.local,
    detalhe: o.detalhe ?? null,
    inicio: o.inicio.toISOString(),
    fim: o.fim.toISOString(),
  };
}

function saudacao(minutos: number) {
  if (minutos < 12 * 60) return "Bom dia";
  if (minutos < 18 * 60) return "Boa tarde";
  return "Boa noite";
}

export default async function Hoje() {
  const usuario = await exigirUsuario();
  const agora = new Date();
  const [p, meta] = await Promise.all([
    painelHoje(usuario.id, agora),
    resumoDaMetaParaHome(usuario.id, agora),
  ]);
  const nome = usuario.name?.split(" ")[0];
  const local = partesLocais(agora, p.fuso);
  const totalSemana = Object.values(p.minutosPorArea).reduce((a, b) => a + b, 0);

  // Linha do dia: a agenda com as refeições e o treino da Meta nos seus horários. Se a agenda já
  // trouxer um bloco da área Meta, o treino não entra de novo.
  const daAgenda = p.doDia.map((o) => {
    const inicio = partesLocais(o.inicio, p.fuso);
    return {
      origem: "agenda" as const,
      o,
      chave: o.chave,
      minutos: o.diaInteiro || inicio.data !== p.hoje ? 0 : inicio.minutos,
      diaInteiro: o.diaInteiro,
      encerrado: o.fim < agora || Boolean(o.feita),
    };
  });
  const daMeta = (
    meta ? itensDaMetaNoDia(meta, { comTreino: !p.doDia.some((o) => o.areaId === "meta") }) : []
  ).map((i: ItemMetaDoDia) => ({
    origem: "meta" as const,
    i,
    chave: i.chave,
    minutos: hmParaMin(i.inicio),
    diaInteiro: i.tipo === "descanso",
    encerrado: i.feito || (i.tipo === "treino" && hmParaMin(i.fim ?? i.inicio) <= local.minutos),
  }));
  const linhaDoDia = intercalarPorHorario(daAgenda, daMeta);
  const proximos: ItemProximo[] = proximosDaLinha(linhaDoDia, {
    minutosAgora: local.minutos,
    ignorar: [(p.atual ?? p.proximo)?.chave ?? ""],
  }).map((x) =>
    x.origem === "agenda"
      ? {
          chave: x.chave,
          hora: horaLocal(x.o.inicio, p.fuso),
          titulo: x.o.titulo,
          area: x.o.areaId,
        }
      : {
          chave: x.chave,
          hora: x.i.inicio,
          titulo: x.i.titulo,
          area: x.i.tipo === "refeicao" ? "pessoal" : "meta",
        },
  );

  return (
    <>
      <CabecalhoPagina
        sobre={dataLonga(p.hoje)}
        titulo={`${saudacao(local.minutos)}${nome ? `, ${nome}` : ""}`}
        acoes={
          // No iPhone e no iPad vertical as abas não têm o assistente: o atalho fica aqui.
          <BotaoLink
            href="/voz"
            variante="secundario"
            pequeno
            aria-label="Abrir o assistente de voz"
          >
            <Icone nome="microfone" tamanho={18} /> Assistente
          </BotaoLink>
        }
      />
      <div className={layout.colunas}>
        <div className={layout.pilha}>
          <CartaoAgora
            atual={paraCliente(p.atual)}
            proximo={paraCliente(p.proximo)}
            fuso={p.fuso}
            agoraServidor={Math.floor(agora.getTime() / 60_000) * 60_000}
          />
          <ProximosHoje itens={proximos} />
          {meta && <CartaoMeta hoje={meta} minutosAgora={local.minutos} />}
          {p.plano?.iniciado === false && (
            <Cartao aria-labelledby="comece-plano">
              <CartaoCabeca titulo={<span id="comece-plano">Comece o plano</span>} />
              <p className={layout.meta} style={{ marginBottom: 14 }}>
                Marque o que você já concluiu e o plano libera o resto, um conteúdo de cada vez.
              </p>
              <BotaoLink href="/plano/inicio" variante="primario">
                Comece o plano
              </BotaoLink>
            </Cartao>
          )}
          {p.plano?.iniciado && <PlanoNoHoje plano={p.plano} />}
          <CartaoCardsHoje inicial={p.cards} />
          <Cartao aria-labelledby="linha-do-dia">
            <CartaoCabeca
              titulo={<span id="linha-do-dia">Linha do dia</span>}
              acao={<Link href="/agenda">Ver agenda</Link>}
            />
            {linhaDoDia.length ? (
              <ul className={layout.lista}>
                {linhaDoDia.map((x) => {
                  if (x.origem === "meta") {
                    return <LinhaDaMeta key={x.chave} item={x.i} passada={x.encerrado} />;
                  }
                  const o = x.o;
                  return (
                    <LinhaAgenda
                      key={o.chave}
                      hora={o.diaInteiro ? "dia" : horaLocal(o.inicio, p.fuso)}
                      area={o.areaId}
                      titulo={o.titulo}
                      meta={
                        o.diaInteiro
                          ? "Dia inteiro"
                          : `${horaLocal(o.inicio, p.fuso)} – ${horaLocal(o.fim, p.fuso)}${o.local ? ` · ${o.local}` : ""}${o.movida ? " · horário mudado hoje" : ""}${o.noEstagio ? " · no estágio" : ""}${o.feita ? " · feita" : ""}`
                      }
                      detalhe={o.detalhe}
                      passada={o.fim < agora || o.feita}
                      editar={alvoDeEdicao(o)}
                    />
                  );
                })}
              </ul>
            ) : (
              <EstadoVazio>Nada na agenda de hoje.</EstadoVazio>
            )}
          </Cartao>
          {p.pendentes.total > 0 && (
            <Cartao aria-labelledby="pendentes">
              <CartaoCabeca
                titulo={<span id="pendentes">Sessões pendentes</span>}
                acao={<span className="mono">{p.pendentes.total}</span>}
              />
              <ListaSessoes
                sessoes={p.pendentes.lista.map((x) => ({
                  id: x.id,
                  rotulo: `${dataCurta(x.data)}${x.turno === "tarde" ? " (tarde)" : ""}`,
                  texto: tituloDaSessao(x),
                  feita: false,
                }))}
              />
            </Cartao>
          )}
        </div>
        <div className={layout.pilha}>
          <Cartao aria-labelledby="equilibrio">
            <CartaoCabeca
              titulo={<span id="equilibrio">Equilíbrio da semana</span>}
              acao={<span className="mono">{duracaoTexto(totalSemana)}</span>}
            />
            <GraficoPentagono minutos={p.minutosPorArea} />
          </Cartao>
          <Cartao aria-labelledby="prazos">
            <CartaoCabeca
              titulo={<span id="prazos">Próximos prazos</span>}
              acao={<Link href="/provas">Ver todos</Link>}
            />
            {p.prazos.length ? (
              <ul className={layout.lista}>
                {p.prazos.map((a) => (
                  <li key={a.chave}>
                    <Link href={a.href} className={layout.itemLink} data-area={a.area}>
                      <span className={layout.itemTexto}>
                        <span className={layout.itemTitulo}>{a.titulo}</span>
                        <span className={layout.meta}>
                          {a.descricao} ·{" "}
                          <span className="mono">
                            {dataCurta(partesLocais(a.quando, p.fuso).data)}
                          </span>
                        </span>
                      </span>
                      <Contagem alvo={a.quando} agora={agora} fuso={p.fuso} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EstadoVazio>Nenhum prazo pela frente.</EstadoVazio>
            )}
          </Cartao>
          <Cartao aria-labelledby="lembretes-hoje">
            <CartaoCabeca
              titulo={<span id="lembretes-hoje">Lembretes</span>}
              acao={<Link href="/lembretes">Ver todos</Link>}
            />
            {p.lembretes.length ? (
              <ListaLembretes
                lembretes={p.lembretes.map((l) => ({
                  id: l.id,
                  texto: l.texto,
                  hora: horaLocal(l.quando, p.fuso),
                  concluido: l.concluido,
                  atrasado: !l.concluido && partesLocais(l.quando, p.fuso).data < p.hoje,
                }))}
              />
            ) : (
              <EstadoVazio
                acao={
                  <BotaoLink href="/lembretes" pequeno>
                    Criar lembrete
                  </BotaoLink>
                }
              >
                Nenhum lembrete para hoje.
              </EstadoVazio>
            )}
          </Cartao>
        </div>
      </div>
    </>
  );
}
