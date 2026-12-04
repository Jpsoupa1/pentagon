"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { AREAS } from "@/lib/areas";
import { useRelogio } from "@/lib/cliente/hooks";
import { TIPO_AVALIACAO_NOME, type AreaId, type TipoAvaliacao } from "@/lib/dominio";
import { DIAS_CURTOS, diaDaSemana, partesLocais } from "@/lib/tempo";
import { CabecalhoSecao } from "../ui/Lista";
import { EstadoVazio } from "../ui/EstadoVazio";
import { LinhaAgenda } from "../ui/LinhaAgenda";
import { diasDaSemana, emAndamento, nomeDoDia, ordenarDoDia, resolverDia } from "./agenda/dia";
import { FaixaDaSemana } from "./agenda/FaixaDaSemana";
import s from "./Agenda.module.css";

export type OcorrenciaAgenda = {
  chave: string;
  origem: "evento" | "sessao" | "bloco" | "marco" | "feriado" | "treino";
  eventId: string;
  dataOriginal: string;
  recorrente: boolean;
  titulo: string;
  areaId: AreaId;
  local: string | null;
  inicio: string;
  fim: string;
  diaInteiro: boolean;
  movida: boolean;
  /** Sessão de estudo que acontece durante o estágio, de propósito. */
  noEstagio?: boolean;
  /** A tarefa do dia, no bloco da Segurança. */
  detalhe?: string;
};
export type PrazoAgenda = {
  id: string;
  tipo: TipoAvaliacao;
  titulo: string;
  sigla: string | null;
  entregaEm: string;
};

type Marcada = OcorrenciaAgenda & { data: string; inicioMin: number; fimMin: number };

function hm(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

function alvoDeEdicao(o: OcorrenciaAgenda) {
  if (o.origem !== "evento") return undefined;
  return {
    eventId: o.eventId,
    dataOriginal: o.dataOriginal,
    titulo: o.titulo,
    areaId: o.areaId,
    inicio: o.inicio,
    fim: o.fim,
    movida: o.movida,
    recorrente: o.recorrente,
  };
}

/**
 * Agenda: a faixa da semana, a lista do dia escolhido e as aulas da semana.
 * O servidor carrega a semana inteira; trocar de dia dentro dela só muda a URL (`?dia=`), sem
 * nova busca. Outra semana é uma navegação normal.
 */
export function Agenda({
  de,
  diaInicial,
  hoje: hojeServidor,
  ocorrencias,
  prazos,
  fuso,
}: {
  /** Segunda-feira da semana carregada. */
  de: string;
  /** O dia que o servidor resolveu da URL. */
  diaInicial: string;
  hoje: string;
  ocorrencias: OcorrenciaAgenda[];
  prazos: PrazoAgenda[];
  fuso: string;
}) {
  const params = useSearchParams();
  const agora = useRelogio();
  const [filtro, setFiltro] = useState<AreaId | "todas">("todas");
  const dias = useMemo(() => diasDaSemana(de), [de]);

  const agoraLocal = agora ? partesLocais(new Date(agora), fuso) : null;
  const hoje = agoraLocal?.data ?? hojeServidor;
  // A URL manda, inclusive depois de trocar de dia pelo cliente; fora da semana carregada, vale o
  // dia que o servidor resolveu (a nova semana ainda está chegando).
  const doUrl = resolverDia(
    { dia: params.get("dia") ?? undefined, semana: params.get("semana") ?? undefined },
    hoje,
  );
  const dia = dias.includes(doUrl) ? doUrl : diaInicial;

  const escolher = (d: string) => {
    // A API de histórico do navegador é integrada ao Next: atualiza useSearchParams sem pedir a página.
    window.history.replaceState(null, "", `?dia=${d}`);
  };

  const visiveis = useMemo<Marcada[]>(
    () =>
      ocorrencias
        .filter((o) => filtro === "todas" || o.areaId === filtro)
        .map((o) => {
          const ini = partesLocais(new Date(o.inicio), fuso);
          const fim = partesLocais(new Date(o.fim), fuso);
          return {
            ...o,
            data: ini.data,
            inicioMin: ini.minutos,
            fimMin: fim.data === ini.data ? fim.minutos : 24 * 60,
          };
        }),
    [ocorrencias, filtro, fuso],
  );
  const prazosVisiveis = useMemo(
    () => (filtro === "todas" || filtro === "provas" ? prazos : []),
    [prazos, filtro],
  );

  const itens = ordenarDoDia(
    visiveis
      .filter((o) => o.data === dia)
      .map((o) => ({ dado: o, minutos: o.inicioMin, diaInteiro: o.diaInteiro })),
    prazosVisiveis
      .map((p) => ({ dado: p, ...partesLocais(new Date(p.entregaEm), fuso) }))
      .filter((p) => p.data === dia)
      .map((p) => ({ dado: p.dado, minutos: p.minutos })),
  );

  const aulas = useMemo(() => {
    const vistas = new Set<string>();
    return visiveis
      .filter((o) => o.areaId === "aulas")
      .sort((a, b) => a.data.localeCompare(b.data) || a.inicioMin - b.inicioMin)
      .filter((o) => {
        const chave = `${o.data}|${o.titulo}`;
        if (vistas.has(chave)) return false;
        vistas.add(chave);
        return true;
      });
  }, [visiveis]);

  const minutosAgora = dia === hoje ? (agoraLocal?.minutos ?? null) : null;

  return (
    <div className={s.agenda}>
      <FaixaDaSemana dias={dias} dia={dia} hoje={hoje} aoEscolher={escolher} />

      <label className={s.filtro}>
        <span className="sr-only">Filtrar por área</span>
        <select value={filtro} onChange={(e) => setFiltro(e.target.value as AreaId | "todas")}>
          <option value="todas">Todas as áreas</option>
          {AREAS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nome}
            </option>
          ))}
          {ocorrencias.some((o) => o.areaId === "meta") && <option value="meta">Meta</option>}
        </select>
      </label>

      <section aria-label="Lista do dia" className={s.secao}>
        <CabecalhoSecao titulo={nomeDoDia(dia)} />
        {itens.length ? (
          <ul className={s.lista}>
            {itens.map((i) => {
              if (i.tipo === "prazo") {
                const p = i.dado;
                return (
                  <LinhaAgenda
                    key={p.id}
                    hora={partesLocais(new Date(p.entregaEm), fuso).hora}
                    area="provas"
                    titulo={
                      <Link href={`/provas?item=${p.id}`} className={s.link}>
                        {p.titulo}
                      </Link>
                    }
                    meta={`${TIPO_AVALIACAO_NOME[p.tipo]}${p.sigla ? ` · ${p.sigla}` : ""}`}
                  />
                );
              }
              const o = i.dado;
              const agoraNele =
                minutosAgora !== null && !o.diaInteiro
                  ? emAndamento(o.inicioMin, o.fimMin, minutosAgora)
                  : false;
              return (
                <LinhaAgenda
                  key={o.chave}
                  hora={o.diaInteiro ? "dia" : hm(o.inicioMin)}
                  area={o.areaId}
                  titulo={o.titulo}
                  meta={
                    o.diaInteiro ? (
                      "Dia inteiro"
                    ) : (
                      <>
                        <span className={s.num}>
                          {hm(o.inicioMin)} – {hm(o.fimMin % 1440)}
                        </span>
                        {o.local ? ` · ${o.local}` : ""}
                        {o.movida ? " · horário mudado neste dia" : ""}
                        {o.noEstagio ? " · no estágio" : ""}
                      </>
                    )
                  }
                  detalhe={o.detalhe}
                  passada={minutosAgora !== null && !o.diaInteiro && o.fimMin <= minutosAgora}
                  fim={
                    agoraNele ? (
                      <span className={s.agora} data-area={o.areaId}>
                        Agora
                      </span>
                    ) : undefined
                  }
                  editar={alvoDeEdicao(o)}
                />
              );
            })}
          </ul>
        ) : (
          <EstadoVazio>Nada marcado para este dia</EstadoVazio>
        )}
      </section>

      {aulas.length > 0 && (
        <section aria-label="Aulas da semana" className={s.secao}>
          <CabecalhoSecao titulo="Aulas da semana" />
          <ul className={`${s.lista} ${s.aulas}`}>
            {aulas.map((o, i) => (
              <li key={o.chave} className={s.aula}>
                <span className={s.aulaDia}>
                  {i === 0 || aulas[i - 1].data !== o.data ? DIAS_CURTOS[diaDaSemana(o.data)] : ""}
                </span>
                <span>{o.titulo}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
