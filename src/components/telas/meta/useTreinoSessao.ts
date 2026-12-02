"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { enviar } from "@/lib/cliente/api";
import { enfileirar, esvaziarFila } from "@/lib/cliente/fila";
import type { AbrirSessaoApi, FichaApi, ResumoSessaoApi, SerieApi } from "@/lib/meta-api";
import { formatarKg } from "@/lib/meta/formato";
import {
  estadoInicial,
  herdarCarga,
  novaChave,
  primeiroEmAberto,
  resumoLocal,
  trocarVariante,
  validarSerie,
  type ExercicioDaFicha,
  type LinhaSerie,
  type ResumoLocal,
} from "./treino-regras";
import { som } from "./treino-som";
import type { TimerDaTela } from "./useTimerDescanso";

export type Fim =
  | { origem: "servidor"; resumo: ResumoSessaoApi }
  /** Sem internet: o resumo é o da tela, e o servidor conclui quando a fila andar. */
  | { origem: "local"; resumo: ResumoLocal };

type Sessao = { ok: true; id: string } | { ok: false; erro: string };

/**
 * A sessão de treino na tela: linhas das séries, variante, exercício aberto e o Concluir.
 * Cada gravação é otimista (a linha muda na hora) e volta ao que era se o servidor recusar.
 * A série vai pela fila offline com uma `chave_idem` nova por gravação, então reenviar não duplica.
 */
export function useTreinoSessao(
  ficha: FichaApi,
  descanso: Pick<TimerDaTela, "iniciar" | "restaurar" | "pular">,
) {
  const { exercicios, treino, sessao_concluida_hoje: concluidaHoje } = ficha;
  // Treino já concluído hoje: as séries gravadas voltam para a tela, travadas, com o resumo do servidor.
  const [inicial] = useState(() =>
    estadoInicial({ exercicios, sessao_aberta: ficha.sessao_aberta ?? concluidaHoje }),
  );
  const [linhas, setLinhas] = useState(inicial.linhas);
  const [variantes, setVariantes] = useState(inicial.variantes);
  const [atualId, setAtualId] = useState(() => primeiroEmAberto(exercicios, inicial.linhas));
  const [fim, setFim] = useState<Fim | null>(() =>
    concluidaHoje ? { origem: "servidor", resumo: concluidaHoje.resumo } : null,
  );
  const [concluindo, setConcluindo] = useState(false);
  const [erroConcluir, setErroConcluir] = useState<string | null>(null);

  const sessaoId = useRef<string | null>(ficha.sessao_aberta?.id ?? null);
  const abrindo = useRef<Promise<Sessao> | null>(null);

  const resumo = useMemo(() => resumoLocal(exercicios, linhas), [exercicios, linhas]);
  const salvando = useMemo(
    () => Object.values(linhas).some((l) => l.some((x) => x.enviando)),
    [linhas],
  );

  /** A sessão abre no primeiro toque num campo ou no check, e não ao só olhar a tela. */
  const garantirSessao = useCallback((): Promise<Sessao> => {
    if (sessaoId.current) return Promise.resolve({ ok: true, id: sessaoId.current });
    abrindo.current ??= enviar<AbrirSessaoApi>(
      "POST",
      "/api/meta/sessoes",
      { treino_id: treino.id },
      { semFila: true },
    ).then((r): Sessao => {
      abrindo.current = null;
      if (!r.ok) return { ok: false, erro: r.erro };
      if (!r.dados) return { ok: false, erro: "Não foi possível iniciar o treino." };
      sessaoId.current = r.dados.id;
      return { ok: true, id: r.dados.id };
    });
    return abrindo.current;
  }, [treino.id]);

  const alterar = useCallback(
    (exercicioId: string, numero: number, fn: (l: LinhaSerie) => LinhaSerie) =>
      setLinhas((prev) => ({
        ...prev,
        [exercicioId]: prev[exercicioId].map((l) => (l.numero === numero ? fn(l) : l)),
      })),
    [],
  );

  /** Grava a série no servidor (ou na fila). Devolve a mensagem de erro, ou null se deu certo. */
  async function gravar(
    e: ExercicioDaFicha,
    linha: LinhaSerie,
    concluida: boolean,
    v: { cargaKg: number; reps: number },
  ): Promise<string | null> {
    const sessao = await garantirSessao();
    if (!sessao.ok) return sessao.erro;
    const r = await enviar<SerieApi>("PUT", "/api/meta/series", {
      sessao_id: sessao.id,
      exercicio_id: e.id,
      numero: linha.numero,
      carga_kg: v.cargaKg,
      reps: v.reps,
      concluida,
      variante: linha.variante,
      chave_idem: novaChave(),
    });
    return r.ok ? null : r.erro;
  }

  const salvoDe = (v: { cargaKg: number; reps: number }, concluida: boolean) => ({
    carga: formatarKg(v.cargaKg),
    reps: String(v.reps),
    concluida,
  });

  function editar(exercicioId: string, numero: number, campo: "carga" | "reps", valor: string) {
    alterar(exercicioId, numero, (l) => ({
      ...l,
      [campo]: valor,
      cargaEditada: l.cargaEditada || campo === "carga",
      erro: null,
    }));
  }

  /** O check: conclui a série (e começa o descanso) ou desfaz. */
  async function alternar(e: ExercicioDaFicha, numero: number) {
    const linha = linhas[e.id]?.[numero - 1];
    if (!linha || linha.enviando || fim) return;
    const concluida = !linha.concluida;
    // Desfazer reenvia o que o servidor já tem, não o que está digitado agora.
    const v = validarSerie(concluida ? linha : (linha.salvo ?? linha));
    if (!v.ok) return alterar(e.id, numero, (l) => ({ ...l, erro: v.erro }));

    som.preparar();
    const descansoAnterior = concluida ? descanso.iniciar(e.descanso_s) : null;
    setLinhas((prev) => ({
      ...prev,
      [e.id]: (concluida ? herdarCarga(prev[e.id], numero, linha.carga) : prev[e.id]).map((l) =>
        l.numero === numero ? { ...l, concluida, enviando: true, erro: null } : l,
      ),
    }));

    const erro = await gravar(e, linha, concluida, v);
    if (erro) {
      alterar(e.id, numero, (l) => ({ ...l, concluida: linha.concluida, enviando: false, erro }));
      if (descansoAnterior) descanso.restaurar(descansoAnterior);
      return;
    }
    alterar(e.id, numero, (l) => ({
      ...l,
      carga: formatarKg(v.cargaKg),
      enviando: false,
      salvo: salvoDe(v, concluida),
    }));
  }

  /** Corrigiu carga ou repetições de uma série já feita: grava de novo ao sair do campo. */
  async function salvarEdicao(e: ExercicioDaFicha, numero: number) {
    const linha = linhas[e.id]?.[numero - 1];
    if (!linha?.concluida || linha.enviando || !linha.salvo || fim) return;
    if (linha.carga === linha.salvo.carga && linha.reps === linha.salvo.reps) return;
    const { carga, reps } = linha.salvo;
    const v = validarSerie(linha);
    if (!v.ok) return alterar(e.id, numero, (l) => ({ ...l, carga, reps, erro: v.erro }));

    alterar(e.id, numero, (l) => ({ ...l, enviando: true, erro: null }));
    const erro = await gravar(e, linha, true, v);
    if (erro) return alterar(e.id, numero, (l) => ({ ...l, carga, reps, enviando: false, erro }));
    alterar(e.id, numero, (l) => ({ ...l, enviando: false, salvo: salvoDe(v, true) }));
  }

  function escolherVariante(e: ExercicioDaFicha, variante: string) {
    setVariantes((prev) => ({ ...prev, [e.id]: variante }));
    setLinhas((prev) => ({ ...prev, [e.id]: trocarVariante(e, prev[e.id], variante) }));
  }

  /** Conclui a sessão. Antes esvazia a fila, para que nenhuma série chegue depois do Concluir; se não der, enfileira o Concluir. */
  async function concluir() {
    if (concluindo || fim || salvando) return;
    setConcluindo(true);
    setErroConcluir(null);
    const antes = resumo;
    const id = sessaoId.current;
    if (!id) return setConcluindo(false);
    const url = `/api/meta/sessoes/${id}/concluir`;
    // Sobrou série na fila (sem rede ou erro 5xx): o Concluir entra atrás dela, senão o servidor
    // responderia 409 às séries e a fila as descartaria.
    if (!(await esvaziarFila())) {
      await enfileirar({ metodo: "POST", url });
      setConcluindo(false);
      descanso.pular();
      return setFim({ origem: "local", resumo: antes });
    }
    const r = await enviar<ResumoSessaoApi>("POST", url);
    setConcluindo(false);
    if (!r.ok) return setErroConcluir(r.erro);
    descanso.pular();
    setFim(
      r.enfileirado ? { origem: "local", resumo: antes } : { origem: "servidor", resumo: r.dados },
    );
  }

  return {
    linhas,
    variantes,
    atualId,
    escolherExercicio: setAtualId,
    resumo,
    salvando,
    garantirSessao,
    editar,
    alternar,
    salvarEdicao,
    escolherVariante,
    concluir,
    concluindo,
    erroConcluir,
    fim,
  };
}
