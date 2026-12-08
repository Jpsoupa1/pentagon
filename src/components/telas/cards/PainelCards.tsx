"use client";

import { useState } from "react";
import { estatisticas, sessaoDoDia } from "@/lib/cards";
import { useAcervo } from "@/lib/cliente/cards";
import { BarraProgresso } from "../../ui/BarraProgresso";
import { BotaoLink } from "../../ui/Botao";
import { EstadoVazio } from "../../ui/EstadoVazio";
import { Celula, Linha, ListaAgrupada } from "../../ui/Lista";
import { layout } from "../../ui/Pagina";
import { AcervoVazio, AvisoAcervo, FiltrosTrilhaTema, TituloDaCelula, type Filtro } from "./comum";
import s from "./Cards.module.css";

const pct = (taxa: number) => `${Math.round(taxa * 100)}%`;

/** Tela /cards: quantos faltam hoje, os dois modos e as estatísticas. */
export function PainelCards() {
  const { dados, estado, hoje } = useAcervo();
  const [filtro, setFiltro] = useState<Filtro>({ trilha: "", tema: "" });

  if (!dados || !hoje) return <AvisoAcervo estado={estado} />;
  if (!dados.cards.length) return <AcervoVazio />;

  const faltam = sessaoDoDia(dados.cards, dados.respostas, dados.limite, hoje).length;
  const filtrados = dados.cards.filter(
    (c) =>
      (!filtro.trilha || c.trilha === filtro.trilha) && (!filtro.tema || c.tema === filtro.tema),
  );
  const e = estatisticas(filtrados, dados.respostas, hoje);
  const respondidos = e.porTema.filter((t) => t.taxa !== null);

  return (
    <div className={layout.colunas}>
      <div className={layout.pilha}>
        <section className={s.destaque} aria-labelledby="sessao-do-dia">
          <span className={s.destaqueRotulo} id="sessao-do-dia">
            Sessão do dia
          </span>
          <p className={s.destaqueNumero}>
            <strong>{faltam}</strong> {faltam === 1 ? "card para hoje" : "cards para hoje"}
          </p>
          <p className={s.destaqueMeta}>
            {faltam
              ? `Limite de ${dados.limite} por dia. Atrasados primeiro, depois os do caderno de erros e os novos.`
              : "Tudo revisado por hoje. O tema aleatório continua liberado."}
          </p>
          <div className={s.botoesDestaque}>
            {faltam > 0 && (
              <BotaoLink href="/cards/dia" variante="primario" className={s.comecar}>
                Começar
              </BotaoLink>
            )}
            <BotaoLink href="/cards/aleatorio" variante="claro" className={s.aleatorio}>
              Tema aleatório
            </BotaoLink>
          </div>
        </section>
        <Celula aria-labelledby="por-caixa">
          <TituloDaCelula titulo="Cards por caixa" id="por-caixa" fim={e.total} />
          <FiltrosTrilhaTema cards={dados.cards} valor={filtro} aoMudar={setFiltro} />
          <div className={s.caixas}>
            <div className={s.caixa}>
              <strong>{e.novos}</strong>
              <span>Novos</span>
            </div>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className={s.caixa}>
                <strong>{e.porCaixa[n]}</strong>
                <span>Caixa {n}</span>
              </div>
            ))}
          </div>
          <p className={layout.meta} style={{ marginTop: 12 }}>
            {e.erradosNaSemana}{" "}
            {e.erradosNaSemana === 1 ? "card errado nesta semana" : "cards errados nesta semana"}
            {e.suspensos ? ` · ${e.suspensos} suspenso${e.suspensos === 1 ? "" : "s"}` : ""}
          </p>
        </Celula>
      </div>
      <div className={layout.pilha}>
        <Celula aria-labelledby="acerto-por-tema">
          <TituloDaCelula titulo="Acerto por tema" id="acerto-por-tema" />
          {respondidos.length ? (
            <ul className={s.temas}>
              {respondidos.map((t) => (
                <li key={`${t.trilha}/${t.tema}`} className={s.tema}>
                  <span className={s.temaTopo}>
                    <span>
                      {t.tema} <span className={layout.meta}>· {t.trilha}</span>
                    </span>
                    <span>
                      {pct(t.taxa!)} · {t.acertos + t.erros}
                    </span>
                  </span>
                  <BarraProgresso valor={t.taxa!} rotulo={`Acerto em ${t.tema}`} />
                </li>
              ))}
            </ul>
          ) : (
            <EstadoVazio>Nenhuma resposta ainda.</EstadoVazio>
          )}
        </Celula>
        <ListaAgrupada aria-label="Acervo">
          <Linha
            href="/cards/acervo"
            titulo="Acervo"
            subtitulo="Ver, editar, suspender ou apagar cards"
            chevron
          />
          <Linha
            href="/cards/importar"
            titulo="Importar"
            subtitulo="Colar o JSON dos chats de estudo"
            chevron
          />
        </ListaAgrupada>
      </div>
    </div>
  );
}
