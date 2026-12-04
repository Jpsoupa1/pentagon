import type { Metadata } from "next";
import { CartaoAgora, type OcorrenciaCliente } from "@/components/telas/CartaoAgora";
import { ListaLembretes } from "@/components/telas/ListaLembretes";
import { ListaSessoes } from "@/components/telas/ListaSessoes";
import { CartaoMeta } from "@/components/telas/meta/CartaoMeta";
import { LinhaDaMeta } from "@/components/telas/meta/LinhaDaMeta";
import { PlanoNoHoje } from "@/components/telas/plano/PlanoNoHoje";
import { CartaoCardsHoje } from "@/components/telas/cards/CartaoCardsHoje";
import { BotaoLink } from "@/components/ui/Botao";
import { Contagem } from "@/components/ui/Contagem";
import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { LinhaAgenda } from "@/components/ui/LinhaAgenda";
import { CabecalhoSecao, Celula, Linha, ListaAgrupada } from "@/components/ui/Lista";
import { CabecalhoPagina, layout } from "@/components/ui/Pagina";
import { ASeguir } from "@/components/telas/hoje/ASeguir";
import { BotoesDoTopo } from "@/components/telas/hoje/BotoesDoTopo";
import { CartaoPentagono } from "@/components/telas/hoje/CartaoPentagono";
import { ResumosDoDia } from "@/components/telas/hoje/ResumosDoDia";
import h from "@/components/telas/hoje/Hoje.module.css";
import { aSeguir, type EventoDoDia } from "@/lib/a-seguir";
import { refeicaoDoPlano, perfilDaApi } from "@/lib/meta/adaptadores";
import { formatarKcal } from "@/lib/meta/formato";
import { metaDoDia, totaisDoDia } from "@/lib/meta/totais";
import { calcularPentagono } from "@/lib/pentagono-dia";
import {
  intercalarPorHorario,
  itensDaMetaNoDia,
  type ItemMetaDoDia,
} from "@/lib/meta/linha-do-dia";
import { dataCurta, dataLonga, hmParaMin, horaLocal, partesLocais } from "@/lib/tempo";
import type { Ocorrencia } from "@/server/agenda/recorrencia";
import { alvoDeEdicao } from "@/lib/alvo";
import { tituloDaSessao } from "@/server/estudos/trilha";
import { exigirUsuario } from "@/server/sessao";
import { painelHojeComAjustes } from "@/server/servicos/agenda";
import { entradaDoPentagonoParaHome } from "@/server/servicos/pentagono";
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

export default async function Hoje() {
  const usuario = await exigirUsuario();
  const agora = new Date();
  const [{ painel: p, ajustes }, meta] = await Promise.all([
    painelHojeComAjustes(usuario.id, agora),
    resumoDaMetaParaHome(usuario.id, agora),
  ]);
  const local = partesLocais(agora, p.fuso);
  const entrada = await entradaDoPentagonoParaHome(usuario.id, {
    agora,
    doDia: p.doDia,
    meta,
    ajustesLidos: ajustes,
  });
  const pentagono = entrada ? calcularPentagono(entrada) : null;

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
  const kcalDaRefeicao = new Map((meta?.refeicoes ?? []).map((r) => [`refeicao:${r.id}`, r.kcal]));
  const eventos: EventoDoDia[] = linhaDoDia.map((x) =>
    x.origem === "agenda"
      ? {
          chave: x.chave,
          titulo: x.o.titulo,
          area: x.o.areaId,
          inicioMin: x.minutos,
          fimMin:
            partesLocais(x.o.fim, p.fuso).data === p.hoje
              ? partesLocais(x.o.fim, p.fuso).minutos
              : 24 * 60,
          diaInteiro: x.diaInteiro,
          encerrado: x.encerrado,
          detalhe: x.o.local ?? x.o.detalhe ?? null,
        }
      : {
          chave: x.chave,
          titulo: x.i.titulo,
          area: "meta",
          inicioMin: x.minutos,
          fimMin: x.i.fim ? hmParaMin(x.i.fim) : null,
          diaInteiro: x.diaInteiro,
          encerrado: x.encerrado,
          detalhe: kcalDaRefeicao.has(x.chave)
            ? `${formatarKcal(kcalDaRefeicao.get(x.chave)!)} kcal`
            : null,
        },
  );
  const seguintes = aSeguir(eventos, local.minutos);
  const kcal = meta
    ? {
        feitas: formatarKcal(
          totaisDoDia(
            meta.refeicoes.map(refeicaoDoPlano),
            meta.refeicoes.filter((r) => r.feito).map((r) => r.id),
          ).kcal,
        ),
        meta: formatarKcal(metaDoDia(perfilDaApi(meta.perfil)).kcal),
      }
    : null;

  return (
    <>
      <CabecalhoPagina sobre={dataLonga(p.hoje)} titulo="Hoje" botoes={<BotoesDoTopo />} />
      <div className={h.cima}>
        {pentagono && <CartaoPentagono resultado={pentagono} />}
        <ASeguir itens={seguintes} />
        <ResumosDoDia
          kcal={kcal}
          prova={entrada ? entrada.prova : undefined}
          estudos={entrada?.estudos ?? null}
        />
      </div>
      <div className={layout.colunas}>
        <div className={layout.pilha}>
          <CartaoAgora
            atual={paraCliente(p.atual)}
            proximo={paraCliente(p.proximo)}
            fuso={p.fuso}
            agoraServidor={Math.floor(agora.getTime() / 60_000) * 60_000}
          />
          {meta && <CartaoMeta hoje={meta} minutosAgora={local.minutos} />}
          {p.plano?.iniciado === false && (
            <section aria-labelledby="comece-plano">
              <CabecalhoSecao titulo={<span id="comece-plano">Comece o plano</span>} />
              <Celula>
                <p className={layout.meta} style={{ marginBottom: 14 }}>
                  Marque o que você já concluiu e o plano libera o resto, um conteúdo de cada vez.
                </p>
                <BotaoLink href="/plano/inicio" variante="primario">
                  Comece o plano
                </BotaoLink>
              </Celula>
            </section>
          )}
          {p.plano?.iniciado && <PlanoNoHoje plano={p.plano} />}
          <CartaoCardsHoje inicial={p.cards} />
          <section aria-labelledby="linha-do-dia">
            <CabecalhoSecao
              titulo={<span id="linha-do-dia">Linha do dia</span>}
              acao={{ rotulo: "Ver agenda", href: "/agenda" }}
            />
            <Celula>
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
            </Celula>
          </section>
          {p.pendentes.total > 0 && (
            <section aria-labelledby="pendentes">
              <CabecalhoSecao
                titulo={
                  <>
                    <span id="pendentes">Sessões pendentes</span>{" "}
                    <span className={`${h.contagemTitulo} mono`}>{p.pendentes.total}</span>
                  </>
                }
              />
              <ListaSessoes
                sessoes={p.pendentes.lista.map((x) => ({
                  id: x.id,
                  rotulo: `${dataCurta(x.data)}${x.turno === "tarde" ? " (tarde)" : ""}`,
                  texto: tituloDaSessao(x),
                  feita: false,
                }))}
              />
            </section>
          )}
        </div>
        <div className={layout.pilha}>
          <section aria-labelledby="prazos">
            <CabecalhoSecao
              titulo={<span id="prazos">Próximos prazos</span>}
              acao={{ rotulo: "Ver todos", href: "/provas" }}
            />
            {p.prazos.length ? (
              <ListaAgrupada>
                {p.prazos.map((a) => (
                  <Linha
                    key={a.chave}
                    href={a.href}
                    titulo={a.titulo}
                    subtitulo={
                      <>
                        {a.descricao} ·{" "}
                        <span className="mono">
                          {dataCurta(partesLocais(a.quando, p.fuso).data)}
                        </span>
                      </>
                    }
                    fim={<Contagem alvo={a.quando} agora={agora} fuso={p.fuso} />}
                  />
                ))}
              </ListaAgrupada>
            ) : (
              <Celula>
                <EstadoVazio>Nenhum prazo pela frente.</EstadoVazio>
              </Celula>
            )}
          </section>
          <section aria-labelledby="lembretes-hoje">
            <CabecalhoSecao
              titulo={<span id="lembretes-hoje">Lembretes</span>}
              acao={{ rotulo: "Ver todos", href: "/lembretes" }}
            />
            <Celula>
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
            </Celula>
          </section>
        </div>
      </div>
    </>
  );
}
