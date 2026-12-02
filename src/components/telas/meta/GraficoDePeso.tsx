"use client";

import { useId, useState } from "react";
import { GRAFICO, type GeometriaDoGrafico } from "@/lib/meta/grafico";
import { formatarData, formatarKg } from "@/lib/meta/formato";
import s from "./Progresso.module.css";

/**
 * Gráfico de peso em SVG próprio (sem biblioteca). Metas tracejadas (verde e roxa), trajetória
 * planejada pontilhada, pesagem oficial como ponto azul de miolo branco e peso do dia como ponto
 * pequeno. Tocar (ou Enter) num ponto mostra a data e o peso logo abaixo; o texto da tendência e
 * o `<title>`/`<desc>` dão o mesmo conteúdo a quem não enxerga o desenho.
 */
export function GraficoDePeso({
  geometria,
  titulo,
  descricao,
}: {
  geometria: GeometriaDoGrafico;
  titulo: string;
  descricao: string;
}) {
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const idTitulo = useId();
  const idDescricao = useId();
  const escolhido = geometria.pontos.find((p) => p.id === selecionado) ?? null;
  const rotulo = (p: GeometriaDoGrafico["pontos"][number]) =>
    `${formatarData(p.data, true)}: ${formatarKg(p.pesoKg)} kg, ${p.oficial ? "pesagem oficial" : "peso do dia"}`;

  return (
    <div>
      <svg
        viewBox={`0 0 ${GRAFICO.largura} ${GRAFICO.altura}`}
        className={s.grafico}
        role="group"
        aria-labelledby={`${idTitulo} ${idDescricao}`}
      >
        <title id={idTitulo}>{titulo}</title>
        <desc id={idDescricao}>{descricao}</desc>
        {geometria.metas.map((m) => (
          <g key={m.qual}>
            <line
              x1={34}
              x2={GRAFICO.direita}
              y1={m.y}
              y2={m.y}
              className={m.qual === 1 ? s.linhaMeta1 : s.linhaMeta2}
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
            <text
              x={0}
              y={m.y + 4}
              className={`${s.rotuloMeta} ${m.qual === 1 ? s.rotuloMeta1 : s.rotuloMeta2}`}
            >
              {formatarKg(m.kg)}
            </text>
          </g>
        ))}
        <line
          x1={34}
          x2={GRAFICO.direita}
          y1={geometria.base.y}
          y2={geometria.base.y}
          className={s.linhaBase}
        />
        <text x={0} y={geometria.base.y + 4} className={s.rotuloEixo}>
          {geometria.base.kg}
        </text>
        <path
          d={geometria.planejada}
          fill="none"
          className={s.planejada}
          strokeWidth={2}
          strokeDasharray="2 5"
          strokeLinecap="round"
        />
        {geometria.meses.map((m) => (
          <text key={m.rotulo + m.x} x={m.x - 6} y={GRAFICO.rotuloMes} className={s.rotuloEixo}>
            {m.rotulo}
          </text>
        ))}
        {geometria.pontos.map((p) => (
          <g
            key={p.id}
            className={s.ponto}
            role="button"
            tabIndex={0}
            aria-label={rotulo(p)}
            aria-pressed={selecionado === p.id}
            onClick={() => setSelecionado(selecionado === p.id ? null : p.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setSelecionado(selecionado === p.id ? null : p.id);
              }
            }}
          >
            {/* Alvo de toque maior que o desenho. */}
            <circle cx={p.x} cy={p.y} r={16} fill="transparent" className={s.pontoAnel} />
            {p.oficial ? (
              <circle cx={p.x} cy={p.y} r={7} strokeWidth={4} className={s.pontoOficial} />
            ) : (
              <circle cx={p.x} cy={p.y} r={3.5} className={s.pontoDia} />
            )}
            {selecionado === p.id && (
              <circle cx={p.x} cy={p.y} r={11} className={s.pontoSelecionado} />
            )}
          </g>
        ))}
      </svg>
      <p className={s.leitura} aria-live="polite">
        {escolhido
          ? rotulo(escolhido)
          : geometria.pontos.length
            ? "Toque num ponto para ver a data e o peso."
            : ""}
      </p>
    </div>
  );
}
