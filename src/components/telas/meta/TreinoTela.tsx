"use client";

import { useEffect, useRef, useState } from "react";
import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { Celula, RodapeSecao } from "@/components/ui/Lista";
import type { FichaApi } from "@/lib/meta-api";
import { DIAS } from "@/lib/tempo";
import { CabecalhoDaMeta } from "./CabecalhoDaMeta";
import { formatarVolume, horaCurta } from "./treino-regras";
import { som } from "./treino-som";
import { manterTelaAcesa } from "./treino-tela-acesa";
import { TreinoChips } from "./TreinoChips";
import { BotaoConcluir, TreinoConcluir } from "./TreinoConcluir";
import { TreinoDepois } from "./TreinoDepois";
import { TreinoExercicio } from "./TreinoExercicio";
import { TreinoHistorico } from "./TreinoHistorico";
import { TreinoRodape } from "./TreinoRodape";
import { useTimerDescanso } from "./useTimerDescanso";
import { useTreinoSessao, type Fim } from "./useTreinoSessao";
import s from "./Treino.module.css";

/** "12 de 20 séries · 3.450 kg", venha o resumo do servidor ou o da própria tela (sem internet). */
function resumoEmTexto(fim: Fim) {
  const local = fim.origem === "local";
  const feitas = local ? fim.resumo.feitas : fim.resumo.series_feitas;
  const previstas = local ? fim.resumo.previstas : fim.resumo.series_previstas;
  const volume = local ? fim.resumo.volumeKg : fim.resumo.volume_kg;
  return `${feitas} de ${previstas} séries · ${formatarVolume(volume)} kg`;
}

/**
 * Aba Treino da Meta. O servidor entrega a ficha (e decide quem pode ver); aqui ficam as séries,
 * o descanso por `termina_em`, a tela acesa e o Concluir. Troque o treino pelos chips: cada um é
 * um link, e a tela é remontada com a ficha nova (`key` na página).
 */
export function TreinoTela({
  ficha,
  letraDoDia,
}: {
  ficha: FichaApi;
  /** Letra do treino de hoje, ou null no dia de descanso. */
  letraDoDia: string | null;
}) {
  const { treino, treinos, exercicios } = ficha;
  const descanso = useTimerDescanso(som.tocar);
  const sessao = useTreinoSessao(ficha, descanso);
  const [concluirAberto, setConcluirAberto] = useState(false);
  const [historicoDe, setHistoricoDe] = useState<string | null>(null);
  const telaRef = useRef<HTMLDivElement>(null);
  // Número da série que iniciou o descanso em andamento: o "Pular" devolve o foco ao check dela.
  const serieDoDescanso = useRef<number | null>(null);

  // A tela não apaga enquanto o treino está aberto; o descanso não depende disso.
  useEffect(() => manterTelaAcesa({ wakeLock: navigator.wakeLock, documento: document }), []);

  const atual = exercicios.find((e) => e.id === sessao.atualId) ?? exercicios[0];
  const ehHoje = treino.letra === letraDoDia;
  const sobre = `${DIAS[treino.dia_semana]}${ehHoje ? " · hoje" : ""} · ${horaCurta(treino.horario_inicio)} às ${horaCurta(treino.horario_fim)}`;

  // Sem o check (o exercício mudou), o foco vai ao primeiro campo da lista, nunca ao body.
  function pular() {
    descanso.pular();
    const tela = telaRef.current;
    const numero = serieDoDescanso.current;
    const check =
      numero && tela?.querySelector<HTMLElement>(`[aria-label="Concluir série ${numero}"]`);
    (check || tela?.querySelector<HTMLElement>("input:not(:disabled)"))?.focus();
  }

  return (
    <div ref={telaRef} className={s.tela} data-area="meta" data-destaque="verde">
      <CabecalhoDaMeta
        titulo={`${treino.letra} · ${treino.nome}`}
        sobre={sobre}
        botoesExtras={
          <BotaoConcluir
            concluido={sessao.fim !== null}
            desabilitado={sessao.concluindo || sessao.salvando}
            aoClicar={() => setConcluirAberto(true)}
          />
        }
      />
      <TreinoChips treinos={treinos} atual={treino.letra} />

      {sessao.fim && (
        <Celula className={s.concluido} role="status">
          <span>Treino concluído. Bom trabalho.</span>
          <span className={s.concluidoResumo}>{resumoEmTexto(sessao.fim)}</span>
        </Celula>
      )}

      {!atual ? (
        <EstadoVazio>Este treino ainda não tem exercícios cadastrados.</EstadoVazio>
      ) : (
        <div className={s.grade}>
          <TreinoExercicio
            exercicio={atual}
            posicao={exercicios.indexOf(atual) + 1}
            total={exercicios.length}
            variante={sessao.variantes[atual.id]}
            linhas={sessao.linhas[atual.id]}
            bloqueado={sessao.fim !== null}
            aoEditar={(numero, campo, valor) => sessao.editar(atual.id, numero, campo, valor)}
            aoFocar={() => void sessao.garantirSessao()}
            aoSair={(numero) => void sessao.salvarEdicao(atual, numero)}
            aoAlternar={(numero) => {
              serieDoDescanso.current = numero;
              void sessao.alternar(atual, numero);
            }}
            aoEscolherVariante={(v) => sessao.escolherVariante(atual, v)}
            aoAbrirHistorico={() => setHistoricoDe(atual.id)}
          />
          <div className={s.pilha}>
            <TreinoDepois
              exercicios={exercicios}
              atualId={atual.id}
              linhas={sessao.linhas}
              variantes={sessao.variantes}
              aoEscolher={sessao.escolherExercicio}
            />
            <RodapeSecao>
              Termine a 1 ou 2 reps da falha. Bateu o topo em todas as séries: suba 2 a 5%.
            </RodapeSecao>
          </div>
        </div>
      )}

      <TreinoRodape descanso={descanso.estado} aoPular={pular} />

      <TreinoHistorico
        exercicio={exercicios.find((e) => e.id === historicoDe) ?? null}
        aoFechar={() => setHistoricoDe(null)}
      />
      <TreinoConcluir
        aberta={concluirAberto}
        aoFechar={() => setConcluirAberto(false)}
        resumo={sessao.resumo}
        fim={sessao.fim}
        concluindo={sessao.concluindo}
        erro={sessao.erroConcluir}
        aoConfirmar={() => void sessao.concluir()}
      />
    </div>
  );
}
