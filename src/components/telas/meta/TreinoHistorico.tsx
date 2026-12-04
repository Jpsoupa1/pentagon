"use client";

import { useEffect, useState } from "react";
import { Botao } from "@/components/ui/Botao";
import { FolhaInferior } from "@/components/ui/FolhaInferior";
import type { ExercicioApi, HistoricoExercicioApi } from "@/lib/meta-api";
import { formatarKg } from "@/lib/meta/formato";
import { dataCurta } from "@/lib/tempo";
import { GRAFICO, montarGrafico } from "./treino-grafico";
import s from "./Treino.module.css";

type Estado =
  { fase: "carregando" } | { fase: "erro" } | { fase: "pronto"; historico: HistoricoExercicioApi };

function Conteudo({ exercicio }: { exercicio: ExercicioApi }) {
  const [estado, setEstado] = useState<Estado>({ fase: "carregando" });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const aborto = new AbortController();
    fetch(`/api/meta/exercicios/${exercicio.id}/historico`, { signal: aborto.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        setEstado({ fase: "pronto", historico: await r.json() });
      })
      .catch(() => {
        if (!aborto.signal.aborted) setEstado({ fase: "erro" });
      });
    return () => aborto.abort();
  }, [exercicio.id, tentativa]);

  if (estado.fase === "carregando") {
    return (
      <p className={s.paragrafo} role="status">
        Carregando o histórico.
      </p>
    );
  }
  if (estado.fase === "erro") {
    return (
      <div className={s.folha}>
        <p className={s.paragrafo} role="alert">
          Não foi possível carregar o histórico.
        </p>
        <Botao
          variante="secundario"
          onClick={() => {
            setEstado({ fase: "carregando" });
            setTentativa((t) => t + 1);
          }}
        >
          Tentar de novo
        </Botao>
      </div>
    );
  }

  const { sessoes } = estado.historico;
  const grafico = montarGrafico(sessoes);
  if (!grafico) {
    return (
      <p className={s.paragrafo}>
        Ainda não há sessões concluídas deste exercício. Conclua um treino e o histórico aparece
        aqui.
      </p>
    );
  }
  const primeira = grafico.pontos[0];
  const ultima = grafico.pontos[grafico.pontos.length - 1];
  return (
    <div className={s.folha}>
      <svg
        className={s.grafico}
        viewBox={`0 0 ${GRAFICO.largura} ${GRAFICO.altura}`}
        role="img"
        aria-label={grafico.descricao}
      >
        {grafico.guias.map((g) => (
          <g key={g.y}>
            <line
              className={s.graficoGuia}
              x1={GRAFICO.esquerda}
              x2={GRAFICO.largura - GRAFICO.direita}
              y1={g.y}
              y2={g.y}
            />
            <text className={s.graficoTexto} x={GRAFICO.esquerda - 8} y={g.y + 4} textAnchor="end">
              {g.rotulo}
            </text>
          </g>
        ))}
        {grafico.linha && <path className={s.graficoLinha} d={grafico.linha} />}
        {grafico.pontos.map((p, i) => (
          <circle
            key={p.data}
            className={i === grafico.pontos.length - 1 ? s.graficoUltimo : s.graficoPonto}
            cx={p.x}
            cy={p.y}
            r={i === grafico.pontos.length - 1 ? 5 : 4}
          />
        ))}
        <text
          className={s.graficoTexto}
          x={primeira.x}
          y={GRAFICO.altura - 6}
          textAnchor={grafico.pontos.length > 1 ? "start" : "middle"}
        >
          {dataCurta(primeira.data)}
        </text>
        {grafico.pontos.length > 1 && (
          <text className={s.graficoTexto} x={ultima.x} y={GRAFICO.altura - 6} textAnchor="end">
            {dataCurta(ultima.data)}
          </text>
        )}
      </svg>
      <ol className={s.sessoes}>
        {sessoes.map((sessao) => (
          <li key={sessao.sessao_id} className={s.sessao}>
            <span className={s.sessaoData}>
              {dataCurta(sessao.data)} · melhor carga {formatarKg(sessao.melhor_carga_kg)} kg
            </span>
            <span className={s.sessaoSeries}>
              {sessao.series.map((x) => `${formatarKg(x.carga_kg)} × ${x.reps}`).join(", ")}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Sheet espesso com a evolução da carga do exercício (maior carga por sessão) e as séries de cada dia. */
export function TreinoHistorico({
  exercicio,
  aoFechar,
}: {
  exercicio: ExercicioApi | null;
  aoFechar: () => void;
}) {
  return (
    <FolhaInferior
      aberta={exercicio !== null}
      aoFechar={aoFechar}
      titulo={exercicio ? `Histórico: ${exercicio.nome}` : "Histórico"}
    >
      {exercicio && <Conteudo key={exercicio.id} exercicio={exercicio} />}
    </FolhaInferior>
  );
}
