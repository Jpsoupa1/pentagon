import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AnotarErro } from "@/components/telas/AnotarErro";
import { BotaoNovoDaArea } from "@/components/telas/BotaoNovoDaArea";
import { ListaSessoes } from "@/components/telas/ListaSessoes";
import { RevisaoEspacada } from "@/components/telas/RevisaoEspacada";
import { RevisaoSexta } from "@/components/telas/RevisaoSexta";
import { SessaoHoje } from "@/components/telas/SessaoHoje";
import { SemanaDeEstudos } from "@/components/telas/estudos/SemanaDeEstudos";
import { TrilhaSeguranca } from "@/components/telas/TrilhaSeguranca";
import r from "@/components/telas/Revisao.module.css";
import { BarraProgresso } from "@/components/ui/BarraProgresso";
import { Contagem } from "@/components/ui/Contagem";
import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { LinhaAgenda } from "@/components/ui/LinhaAgenda";
import { CabecalhoSecao, Celula, Linha, ListaAgrupada, RodapeSecao } from "@/components/ui/Lista";
import { CabecalhoPagina, layout } from "@/components/ui/Pagina";
import { alvoDeEdicao } from "@/lib/alvo";
import { chaveTurno, domingoDe, horariosComPadrao } from "@/lib/estudos";
import { barrasDaSemana } from "@/lib/estudos-semana";
import {
  dataCurta,
  dataLonga,
  DIAS_CURTOS,
  diaDaSemana,
  duracaoTexto,
  hmParaMin,
  hojeLocal,
  horaLocal,
  minParaHm,
  paraUtc,
  partesLocais,
} from "@/lib/tempo";
import { tituloDaSessao } from "@/server/estudos/trilha";
import { segurancaEm } from "@/server/roadmap/compartilhamento";
import { recebeConteudoPessoal } from "@/server/permissao";
import { exigirUsuario } from "@/server/sessao";
import { ocorrencias, semanaDe } from "@/server/servicos/agenda";
import { obterAjustes } from "@/server/servicos/ajustes";
import {
  obterTrilha,
  obterTrilhaSeguranca,
  progressoPorFase,
  sessoesEntre,
} from "@/server/servicos/estudos";
import {
  errosDaSemanaAnotados,
  errosParaRevisar,
  notasDasRevisoes,
  obterRevisao,
  resumoDoCaderno,
} from "@/server/servicos/revisao";

export const metadata: Metadata = { title: "Estudos" };

export default async function Estudos() {
  const usuario = await exigirUsuario();
  // Para o dono o Plano é a única entrada de estudo; o resto desta tela fica para as demais contas.
  if (recebeConteudoPessoal(usuario.email)) redirect("/plano");
  const ajustes = await obterAjustes(usuario.id);
  const { fuso } = ajustes;
  const agora = new Date();
  const hoje = hojeLocal(agora, fuso);
  const semana = semanaDe(hoje);
  const domingo = diaDaSemana(hoje) === 0;
  const horarios = horariosComPadrao(ajustes.horariosEstudo);
  const [
    trilha,
    seguranca,
    daSemana,
    fases,
    agendaDaSemana,
    notas,
    caderno,
    paraRevisar,
    anotados,
  ] = await Promise.all([
    obterTrilha(usuario.id),
    obterTrilhaSeguranca(usuario.id),
    sessoesEntre(usuario.id, semana.de, semana.ate),
    progressoPorFase(usuario.id),
    ocorrencias(usuario.id, semana),
    notasDasRevisoes(usuario.id, hoje),
    resumoDoCaderno(usuario.id),
    domingo ? errosParaRevisar(usuario.id, hoje) : Promise.resolve([]),
    errosDaSemanaAnotados(usuario.id, semana.de),
  ]);
  // Bloco diário da trilha de Segurança (compromisso ligado a ela).
  const idsSeguranca = new Set(seguranca?.sessoes.map((x) => x.id));
  const linha = (o: (typeof agendaDaSemana)[number]) => (
    <LinhaAgenda
      key={o.chave}
      hora={DIAS_CURTOS[partesLocais(o.inicio, fuso).diaSemana]}
      area="estudos"
      titulo={o.titulo}
      meta={
        o.diaInteiro
          ? "Dia inteiro"
          : `${horaLocal(o.inicio, fuso)} – ${horaLocal(o.fim, fuso)}${o.local ? ` · ${o.local}` : ""}`
      }
      detalhe={o.detalhe}
      passada={o.fim < agora}
      editar={alvoDeEdicao(o)}
    />
  );
  const sessoesSeguranca = agendaDaSemana.filter(
    (o) => o.origem === "evento" && idsSeguranca.has(o.eventId),
  );
  // Compromissos de Estudos criados pelo usuário (fora das trilhas).
  const proprios = agendaDaSemana.filter(
    (o) => o.origem === "evento" && o.areaId === "estudos" && !idsSeguranca.has(o.eventId),
  );
  const noEstagio = new Set(
    agendaDaSemana.filter((o) => o.origem === "sessao" && o.noEstagio).map((o) => o.eventId),
  );

  if (!trilha) {
    return (
      <>
        <CabecalhoPagina titulo="Estudos" botoes={<BotaoNovoDaArea area="estudos" />} />
        <Celula>
          <EstadoVazio centro>Nenhuma trilha de estudos cadastrada.</EstadoVazio>
        </Celula>
      </>
    );
  }

  // Minutos de estudo por dia: sessões da trilha e blocos do plano, os mesmos do pentágono.
  const minutosPorDia: Record<number, number> = {};
  for (const o of agendaDaSemana) {
    if (o.areaId !== "estudos" || o.diaInteiro || (o.origem !== "sessao" && o.origem !== "bloco")) {
      continue;
    }
    const dia = partesLocais(o.inicio, fuso).diaSemana;
    minutosPorDia[dia] =
      (minutosPorDia[dia] ?? 0) + Math.round((o.fim.getTime() - o.inicio.getTime()) / 60_000);
  }
  const barras = barrasDaSemana(minutosPorDia);
  const totalDaSemana = barras.reduce((soma, b) => soma + b.minutos, 0);

  const horarioDe = (x: { data: string; turno: string }) =>
    horarios[chaveTurno(diaDaSemana(x.data), x.turno)];
  const ligadas = daSemana.filter((x) => horarioDe(x)?.ativo);
  const deHoje = ligadas.filter((x) => x.data === hoje);
  // A sessão em destaque é a primeira de hoje ainda não feita (ou a última, se todas foram feitas).
  const destaque = deHoje.find((x) => x.status === "pendente") ?? deHoje.at(-1);
  const semanaAtual = destaque ?? daSemana[0];
  const faseAtual = semanaAtual ? trilha.fases.find((f) => f.id === semanaAtual.fase) : undefined;
  const inicioDa = (x: { data: string; turno: string; horaInicio: string | null }) =>
    x.horaInicio ?? horarioDe(x).inicio;
  const horario = (x: { data: string; turno: string; horaInicio: string | null }) =>
    `${inicioDa(x)} – ${minParaHm(hmParaMin(inicioDa(x)) + horarioDe(x).minutos)}`;
  // Antes da semana zero: avisa quando a trilha começa.
  const comecaEm = hoje < trilha.inicio ? dataLonga(trilha.inicio).toLowerCase() : null;
  const total = fases.reduce((t, f) => t + f.total, 0);
  const feitas = fases.reduce((t, f) => t + f.feitas, 0);

  const revisaoDaSemana = daSemana.find((x) => x.categoria === "revisao_semanal");
  const revisao = revisaoDaSemana ? await obterRevisao(usuario.id, revisaoDaSemana.weekId) : null;
  const conteudoDoDia = (data: string) =>
    daSemana.find((x) => x.data === data && x.categoria === "conteudo")?.conteudo;
  const padraoErro = {
    data: hoje,
    tema: (destaque && conteudoDoDia(destaque.data)) ?? semanaAtual?.tema ?? "",
  };
  const roteiro = (variante: "claro" | "secundario") =>
    revisaoDaSemana && (
      <RevisaoSexta
        weekId={revisaoDaSemana.weekId}
        semana={revisaoDaSemana.semana}
        inicial={revisao}
        erros={anotados.map((e) => ({ id: e.id, tema: e.tema, errei: e.errei }))}
        padraoErro={{
          data: revisaoDaSemana.data <= hoje ? hoje : revisaoDaSemana.data,
          tema: revisaoDaSemana.tema,
          origem: "revisao_semanal",
          sessaoId: revisaoDaSemana.id,
        }}
        variante={variante}
      />
    );
  const extraDoDestaque =
    destaque?.categoria === "revisao_semanal"
      ? roteiro("secundario")
      : destaque?.categoria === "pratica" && (
          <AnotarErro
            variante="secundario"
            padrao={{
              data: destaque.data,
              tema: conteudoDoDia(destaque.data) ?? destaque.tema,
              origem: "pratica",
              sessaoId: destaque.id,
            }}
          />
        );

  return (
    <>
      <CabecalhoPagina
        titulo="Estudos"
        botoes={<BotaoNovoDaArea area="estudos" />}
        sobre={
          semanaAtual
            ? `${trilha.nome} · semana ${semanaAtual.semana} de 49${faseAtual ? ` · ${faseAtual.nome}` : ""}`
            : comecaEm
              ? `${trilha.nome} · começa ${comecaEm}`
              : trilha.nome
        }
      />
      <div className={layout.colunas}>
        <div className={layout.pilha}>
          <SessaoHoje
            agoraServidor={Math.floor(agora.getTime() / 60_000) * 60_000}
            extra={extraDoDestaque || undefined}
            sessao={
              destaque
                ? {
                    id: destaque.id,
                    rotulo: `${deHoje.length > 1 ? `Sessão ${deHoje.indexOf(destaque) + 1} de ${deHoje.length}` : "Sessão de hoje"} · ${horario(destaque)}${noEstagio.has(destaque.id) ? " · no estágio" : ""}`,
                    titulo: tituloDaSessao(destaque),
                    detalhe: `Tema: ${destaque.tema}${destaque.parte ? ` (parte ${destaque.parte})` : ""}`,
                    minutos: horarioDe(destaque).minutos,
                    feita: destaque.status === "feita",
                  }
                : null
            }
          />
          <SemanaDeEstudos barras={barras} total={duracaoTexto(totalDaSemana)} />
          <section aria-labelledby="sessoes-semana">
            <CabecalhoSecao titulo={<span id="sessoes-semana">Sessões da semana</span>} />
            {ligadas.length ? (
              <ListaSessoes
                sessoes={ligadas.map((x) => ({
                  id: x.id,
                  rotulo: `${DIAS_CURTOS[diaDaSemana(x.data)]} ${inicioDa(x)}`,
                  texto: tituloDaSessao(x),
                  feita: x.status === "feita",
                }))}
              />
            ) : (
              <Celula>
                <EstadoVazio>
                  {comecaEm ? `A trilha começa ${comecaEm}.` : "Nenhuma sessão nesta semana."}
                </EstadoVazio>
              </Celula>
            )}
            {ligadas.length > 0 && (
              <RodapeSecao>
                {ligadas.filter((x) => x.status === "feita").length} de {ligadas.length} sessões
                feitas.
              </RodapeSecao>
            )}
          </section>
          {proprios.length > 0 && (
            <section aria-labelledby="fora-da-trilha">
              <CabecalhoSecao
                titulo={<span id="fora-da-trilha">Seus estudos fora da trilha</span>}
              />
              <Celula data-area="estudos">
                <ul className={layout.lista}>{proprios.map(linha)}</ul>
              </Celula>
            </section>
          )}
          <section aria-labelledby="caderno">
            <CabecalhoSecao
              titulo={<span id="caderno">{domingo ? "Revisão espaçada" : "Caderno de erros"}</span>}
            />
            <Celula data-area="estudos">
              {domingo ? (
                <RevisaoEspacada
                  erros={paraRevisar.map((e) => ({
                    id: e.id,
                    rotulo: `${dataCurta(e.data)} · revisar em ${dataCurta(e.revisarEm)}`,
                    tema: e.tema,
                    errei: e.errei,
                    correto: e.correto,
                  }))}
                />
              ) : (
                <p className={r.vazio}>
                  {caderno.abertos
                    ? `${caderno.abertos} ${caderno.abertos === 1 ? "erro" : "erros"} no caderno. A próxima revisão é no domingo, ${dataCurta(domingoDe(caderno.proxima! > hoje ? caderno.proxima! : hoje))}.`
                    : "Nenhum erro no caderno. Anote os exercícios errados na prática da tarde e na revisão de sexta."}
                </p>
              )}
              <div style={{ marginTop: 12 }}>
                <AnotarErro padrao={padraoErro} variante="secundario" />
              </div>
            </Celula>
          </section>
        </div>
        <div className={layout.pilha}>
          {revisaoDaSemana && (
            <section aria-labelledby="revisao-sexta">
              <CabecalhoSecao titulo={<span id="revisao-sexta">Revisão de sexta</span>} />
              <Celula data-area="estudos">
                <div className={layout.pilha} style={{ gap: 12 }}>
                  <p className={r.vazio}>
                    {revisao?.nota !== null && revisao?.nota !== undefined
                      ? `Nota ${revisao.nota}/10. `
                      : `${dataCurta(revisaoDaSemana.data)}. `}
                    {revisao?.pontosFracos
                      ? `Pontos fracos: ${revisao.pontosFracos}`
                      : "Folha em branco, bateria da semana, correção, nota e pontos fracos."}
                  </p>
                  <div>{roteiro("secundario")}</div>
                  {notas.length > 0 && (
                    <>
                      <p className={layout.meta}>Notas das últimas semanas</p>
                      <ul className={r.notas} aria-label="Notas das revisões de sexta">
                        {notas.map((n) => (
                          <li key={n.weekId}>
                            <span className={r.notaLinha}>
                              <span>
                                Semana {n.semana} · {n.tema}
                                {n.parte ? ` (${n.parte})` : ""}
                              </span>
                              <span className="mono">{n.nota}/10</span>
                            </span>
                            <BarraProgresso
                              valor={(n.nota ?? 0) / 10}
                              rotulo={`Nota da semana ${n.semana}`}
                            />
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </Celula>
            </section>
          )}
          {seguranca && (
            <TrilhaSeguranca
              slug={seguranca.slug}
              nome={seguranca.nome}
              estado={segurancaEm(hoje)}
              hoje={hoje}
              sessoes={sessoesSeguranca.map(linha)}
            />
          )}
          <section aria-labelledby="progresso">
            <CabecalhoSecao
              titulo={<span id="progresso">Progresso por fase</span>}
              acao={{ rotulo: "Roadmap", href: `/trilhas/${trilha.slug}/roadmap` }}
            />
            <Celula data-area="estudos">
              <ul className={layout.lista}>
                {trilha.fases.map((f) => {
                  const p = fases.find((x) => x.fase === f.id) ?? { total: 0, feitas: 0 };
                  return (
                    <li key={f.id} style={{ display: "grid", gap: 6, padding: "10px 0" }}>
                      <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontWeight: f.id === semanaAtual?.fase ? 650 : 500 }}>
                          {f.id === 0 ? f.nome : `Fase ${f.id}: ${f.nome}`}
                        </span>
                        <span className={`${layout.meta} mono`}>
                          {p.feitas}/{p.total}
                        </span>
                      </span>
                      <BarraProgresso
                        valor={p.total ? p.feitas / p.total : 0}
                        rotulo={`Progresso: ${f.nome}`}
                      />
                      {f.prova && <p className={layout.meta}>Fecha com {f.prova}</p>}
                    </li>
                  );
                })}
              </ul>
            </Celula>
            <RodapeSecao>
              {feitas} de {total} sessões feitas na trilha.
            </RodapeSecao>
          </section>
          <section aria-labelledby="certificacoes">
            <CabecalhoSecao titulo={<span id="certificacoes">Certificações e marcos</span>} />
            <ListaAgrupada>
              {trilha.marcos.map((m) => (
                <Linha
                  key={m.data}
                  titulo={m.titulo}
                  subtitulo={`${dataCurta(m.data)} ${m.data.slice(0, 4)}`}
                  fim={<Contagem alvo={paraUtc(m.data, "00:00", fuso)} agora={agora} fuso={fuso} />}
                />
              ))}
            </ListaAgrupada>
          </section>
        </div>
      </div>
    </>
  );
}
