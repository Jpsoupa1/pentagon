import type { Metadata } from "next";
import { BotaoNovoDaArea } from "@/components/telas/BotaoNovoDaArea";
import { Checklist, ConcluirAvaliacao } from "@/components/telas/Acoes";
import { EditarAvaliacao } from "@/components/telas/EditarAvaliacao";
import { GrupoProvas, hrefProvas, type AbaProvas } from "@/components/telas/ListaProvas";
import { ProximaProva } from "@/components/telas/ProximaProva";
import { ChipArea } from "@/components/ui/ChipArea";
import { ControleSegmentadoLinks } from "@/components/ui/ControleSegmentadoLinks";
import { Contagem } from "@/components/ui/Contagem";
import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { Celula, CabecalhoSecao, Linha, ListaAgrupada } from "@/components/ui/Lista";
import { CabecalhoPagina, layout } from "@/components/ui/Pagina";
import { contagemRegressiva } from "@/lib/contagem";
import { TIPO_AVALIACAO_NOME } from "@/lib/dominio";
import { dataLonga, duracaoTexto, horaLocal, partesLocais } from "@/lib/tempo";
import { mediaParcial } from "@/server/agenda/media";
import { idSchema } from "@/server/api";
import { exigirUsuario } from "@/server/sessao";
import { obterAjustes } from "@/server/servicos/ajustes";
import { listarAvaliacoes, obterAvaliacao } from "@/server/servicos/avaliacoes";
import { listarDisciplinas } from "@/server/servicos/disciplinas";

export const metadata: Metadata = { title: "Provas e entregas" };

const ABAS: { aba: AbaProvas; rotulo: string }[] = [
  { aba: "proximas", rotulo: "Próximas" },
  { aba: "feitas", rotulo: "Feitas" },
  { aba: "notas", rotulo: "Notas" },
];

function abaDe(valor: string | string[] | undefined): AbaProvas {
  return ABAS.find((a) => a.aba === valor)?.aba ?? "proximas";
}

export default async function Provas({ searchParams }: PageProps<"/provas">) {
  const usuario = await exigirUsuario();
  const { fuso } = await obterAjustes(usuario.id);
  const [todas, disciplinas] = await Promise.all([
    listarAvaliacoes(usuario.id),
    listarDisciplinas(usuario.id),
  ]);
  const { item, aba: abaParam } = await searchParams;
  const aba = abaDe(abaParam);
  const agora = new Date();
  // Mesmo critério da contagem regressiva: dias de calendário no fuso do usuário (atrasadas entram aqui).
  const emAte7Dias = (d: Date) => contagemRegressiva(d, agora, fuso).dias <= 7;
  const abertas = todas.filter((a) => !a.concluidaEm);
  const feitas = todas.filter((a) => a.concluidaEm).reverse();
  const comNota = todas.filter((a) => a.nota !== null);
  const grupos =
    aba === "proximas"
      ? [
          { titulo: "Próximos 7 dias", itens: abertas.filter((a) => emAte7Dias(a.entregaEm)) },
          { titulo: "Mais adiante", itens: abertas.filter((a) => !emAte7Dias(a.entregaEm)) },
        ]
      : aba === "feitas"
        ? [{ titulo: "Concluídas", itens: feitas }]
        : [{ titulo: "Com nota", itens: comNota }];
  const daAba = grupos.flatMap((g) => g.itens);

  const selecionadaId = idSchema.safeParse(item).success ? (item as string) : daAba[0]?.id;
  const selecionada =
    selecionadaId && todas.some((a) => a.id === selecionadaId)
      ? await obterAvaliacao(usuario.id, selecionadaId)
      : null;
  // A revisão da mais próxima vem do checklist dela (a lista não o carrega).
  const proxima = abertas[0];
  const proximaCompleta = !proxima
    ? null
    : selecionada?.id === proxima.id
      ? selecionada
      : await obterAvaliacao(usuario.id, proxima.id);

  return (
    <>
      <CabecalhoPagina
        titulo="Provas e entregas"
        sobre={`${abertas.length} pendentes`}
        botoes={<BotaoNovoDaArea area="provas" />}
      />
      {!todas.length ? (
        <Celula>
          <EstadoVazio centro>
            Nenhuma prova ou entrega cadastrada. Use o botão Novo item e escolha Provas.
          </EstadoVazio>
        </Celula>
      ) : (
        <div className={layout.listaDetalhe}>
          <div className={layout.pilha}>
            {proxima && proximaCompleta && (
              <ProximaProva
                id={proxima.id}
                titulo={proxima.titulo}
                dias={contagemRegressiva(proxima.entregaEm, agora, fuso).dias}
                quando={`${dataLonga(partesLocais(proxima.entregaEm, fuso).data)} às ${horaLocal(proxima.entregaEm, fuso)}`}
                conteudo={proximaCompleta.anotacoes?.split("\n")[0].trim() || undefined}
                revisao={{
                  feitos: proximaCompleta.checklist.filter((c) => c.feito).length,
                  total: proximaCompleta.checklist.length,
                }}
              />
            )}
            <ControleSegmentadoLinks
              variante="secundario"
              rotulo="Provas"
              atual={hrefProvas(aba)}
              opcoes={ABAS.map((a) => ({ href: hrefProvas(a.aba), rotulo: a.rotulo }))}
            />
            {daAba.length ? (
              grupos.map((g) => (
                <GrupoProvas
                  key={g.titulo}
                  titulo={g.titulo}
                  itens={g.itens}
                  aba={aba}
                  fuso={fuso}
                  agora={agora}
                  selecionadaId={selecionada?.id}
                />
              ))
            ) : (
              <EstadoVazio>Nada aqui.</EstadoVazio>
            )}
          </div>
          {selecionada && (
            <Celula aria-labelledby="detalhe-avaliacao">
              <div className={layout.pilha}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <ChipArea area="provas" texto={TIPO_AVALIACAO_NOME[selecionada.tipo]} />
                  {selecionada.sigla && <ChipArea area="aulas" texto={selecionada.sigla} />}
                  <Contagem alvo={selecionada.entregaEm} agora={agora} fuso={fuso} />
                </div>
                <h2 id="detalhe-avaliacao" style={{ fontSize: 22, fontWeight: 700 }}>
                  {selecionada.titulo}
                </h2>
                <p style={{ color: "var(--label-2)", fontSize: "var(--fs-small)" }}>
                  {dataLonga(partesLocais(selecionada.entregaEm, fuso).data)} ·{" "}
                  {horaLocal(selecionada.entregaEm, fuso)}
                </p>
                <ListaAgrupada>
                  <Linha titulo="Peso" fim={<strong>{selecionada.peso ?? "—"}</strong>} />
                  <Linha titulo="Nota" fim={<strong>{selecionada.nota ?? "—"}</strong>} />
                  {selecionada.sigla && (
                    <Linha
                      titulo={`Média parcial em ${selecionada.sigla}`}
                      fim={
                        <strong>
                          {(() => {
                            const m = mediaParcial(
                              todas.filter((a) => a.subjectId === selecionada.subjectId),
                            );
                            return m === null ? "—" : m.toFixed(1).replace(".", ",");
                          })()}
                        </strong>
                      }
                    />
                  )}
                </ListaAgrupada>
                <section>
                  <CabecalhoSecao titulo="Preparação" nivel={3} />
                  <Checklist avaliacaoId={selecionada.id} itens={selecionada.checklist} />
                </section>
                <section>
                  <CabecalhoSecao titulo="Lembretes" nivel={3} />
                  <p style={{ color: "var(--label-2)" }}>
                    {selecionada.lembrarMin === null
                      ? "Sem aviso"
                      : `Aviso ${duracaoTexto(selecionada.lembrarMin)} antes`}
                  </p>
                </section>
                <section>
                  <CabecalhoSecao titulo="Anotações" nivel={3} />
                  <p style={{ whiteSpace: "pre-wrap", color: "var(--label-2)" }}>
                    {selecionada.anotacoes || "Sem anotações."}
                  </p>
                </section>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <ConcluirAvaliacao id={selecionada.id} concluida={!!selecionada.concluidaEm} />
                  <EditarAvaliacao
                    id={selecionada.id}
                    disciplinas={disciplinas.map(({ id, nome, sigla }) => ({ id, nome, sigla }))}
                    valores={{
                      tipo: selecionada.tipo,
                      titulo: selecionada.titulo,
                      subjectId: selecionada.subjectId,
                      data: partesLocais(selecionada.entregaEm, fuso).data,
                      hora: horaLocal(selecionada.entregaEm, fuso),
                      peso: selecionada.peso,
                      nota: selecionada.nota,
                      anotacoes: selecionada.anotacoes,
                      lembrarMin: selecionada.lembrarMin,
                    }}
                  />
                </div>
              </div>
            </Celula>
          )}
        </div>
      )}
    </>
  );
}
