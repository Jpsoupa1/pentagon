"use client";

import { useId, useState } from "react";
import { ControleSegmentado } from "@/components/ui/ControleSegmentado";
import { Celula } from "@/components/ui/Lista";
import { Vidro } from "@/components/ui/Vidro";
import { GRAFICO, type GeometriaDoGrafico, type VisaoDoGrafico } from "@/lib/meta/grafico";
import { formatarData, formatarKg } from "@/lib/meta/formato";
import s from "./Progresso.module.css";

const VISOES: { valor: VisaoDoGrafico; rotulo: string }[] = [
  { valor: "semanas", rotulo: "Semanas" },
  { valor: "meses", rotulo: "Meses" },
];

/** Posição de um ponto do desenho em % da caixa do gráfico, para o balão HTML ficar sobre ele. */
const porCento = (valor: number, total: number) => `${((valor / total) * 100).toFixed(2)}%`;

/**
 * Gráfico de peso na célula, no estilo do app Saúde, em SVG próprio (sem biblioteca): linha do peso
 * em --tint com pontos, metas tracejadas com o rótulo à direita, trajetória planejada pontilhada e
 * eixo X em meses ou semanas. Tocar (ou Enter) num ponto abre um balão de vidro com a data e o peso.
 * O `<title>`/`<desc>`, os pontos com nome e o texto da tendência dão o mesmo conteúdo a quem não enxerga o desenho.
 */
export function GraficoDePeso({
  geometrias,
  titulo,
  descricao,
  apoio,
  tendencia,
  nota,
}: {
  /** As duas visões, calculadas no servidor. */
  geometrias: Record<VisaoDoGrafico, GeometriaDoGrafico>;
  titulo: string;
  descricao: string;
  /** Linha ao lado do título ("ritmo alvo 0,3 kg/sem"). */
  apoio: string;
  /** Frase da tendência, abaixo do desenho. */
  tendencia: string;
  /** Complemento do rodapé da célula (a faixa planejada da Meta 2). */
  nota: string;
}) {
  const [visao, setVisao] = useState<VisaoDoGrafico>("meses");
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const idTitulo = useId();
  const idDescricao = useId();
  const idRecorte = `recorte-${useId().replace(/:/g, "")}`;
  const geometria = geometrias[visao];
  const escolhido = geometria.pontos.find((p) => p.id === selecionado) ?? null;
  const rotulo = (p: GeometriaDoGrafico["pontos"][number]) =>
    `${formatarData(p.data, true)}: ${formatarKg(p.pesoKg)} kg, ${p.oficial ? "pesagem oficial" : "peso do dia"}`;
  const alternar = (id: string) => setSelecionado(selecionado === id ? null : id);
  // O balão não passa das bordas: nos pontos das pontas ele desliza para dentro.
  const esquerdaDoBalao = escolhido
    ? Math.min(Math.max(escolhido.x, 112), GRAFICO.largura - 112)
    : 0;

  return (
    <Celula className={s.cartao} aria-labelledby="evolucao">
      <div className={s.cabecaCartao}>
        <h2 id="evolucao" className={s.titulo}>
          Evolução
        </h2>
        <span className={s.apoio}>{apoio}</span>
      </div>
      <ControleSegmentado
        variante="secundario"
        rotulo="Período do gráfico"
        valor={visao}
        aoMudar={(v) => {
          setVisao(v);
          setSelecionado(null);
        }}
        opcoes={VISOES}
      />
      <div className={s.quadro}>
        <svg
          viewBox={`0 0 ${GRAFICO.largura} ${GRAFICO.altura}`}
          className={s.grafico}
          role="group"
          aria-labelledby={`${idTitulo} ${idDescricao}`}
        >
          <title id={idTitulo}>{titulo}</title>
          <desc id={idDescricao}>{descricao}</desc>
          <clipPath id={idRecorte}>
            <rect
              x={GRAFICO.esquerda}
              y={GRAFICO.topo - 6}
              width={GRAFICO.direita - GRAFICO.esquerda}
              height={GRAFICO.base - GRAFICO.topo + 12}
            />
          </clipPath>
          {geometria.metas.map((m) => (
            <g key={m.qual}>
              <line
                x1={GRAFICO.esquerda}
                x2={GRAFICO.direita}
                y1={m.y}
                y2={m.y}
                className={s.linhaMeta}
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
              <text x={GRAFICO.direita + 8} y={m.y + 4} className={s.rotuloMeta}>
                {formatarKg(m.kg)} kg
              </text>
            </g>
          ))}
          <line
            x1={GRAFICO.esquerda}
            x2={GRAFICO.direita}
            y1={geometria.base.y}
            y2={geometria.base.y}
            className={s.linhaBase}
          />
          <text x={GRAFICO.direita + 8} y={geometria.base.y + 4} className={s.rotuloEixo}>
            {geometria.base.kg} kg
          </text>
          <path
            d={geometria.planejada}
            fill="none"
            className={s.planejada}
            clipPath={`url(#${idRecorte})`}
            strokeWidth={2}
            strokeDasharray="1 6"
            strokeLinecap="round"
          />
          {geometria.eixo.map((m) => (
            <text
              key={m.rotulo + m.x}
              x={m.x}
              y={GRAFICO.rotuloMes}
              textAnchor="middle"
              className={s.rotuloEixo}
            >
              {m.rotulo}
            </text>
          ))}
          {geometria.pontos.length > 1 && (
            <polyline
              points={geometria.pontos.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
              className={s.linhaPeso}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {geometria.pontos.map((p) => (
            <g
              key={p.id}
              className={s.ponto}
              role="button"
              tabIndex={0}
              aria-label={rotulo(p)}
              aria-pressed={selecionado === p.id}
              onClick={() => alternar(p.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  alternar(p.id);
                }
              }}
            >
              {/* Alvo de toque maior que o desenho. */}
              <circle cx={p.x} cy={p.y} r={16} fill="transparent" className={s.pontoAnel} />
              {p.oficial ? (
                <circle cx={p.x} cy={p.y} r={6} strokeWidth={3.5} className={s.pontoOficial} />
              ) : (
                <circle cx={p.x} cy={p.y} r={3.5} className={s.pontoDia} />
              )}
              {selecionado === p.id && (
                <circle cx={p.x} cy={p.y} r={11} className={s.pontoSelecionado} />
              )}
            </g>
          ))}
        </svg>
        {/* Região viva sempre montada: o leitor de tela ouve o texto entrar. */}
        <div aria-live="polite" className={s.balaoRegiao}>
          {escolhido && (
            <Vidro
              className={s.balao}
              style={{
                left: porCento(esquerdaDoBalao, GRAFICO.largura),
                top: porCento(escolhido.y, GRAFICO.altura),
              }}
            >
              {rotulo(escolhido)}
            </Vidro>
          )}
        </div>
      </div>
      <p className={s.apoio}>{tendencia}</p>
      <p className={s.legenda}>
        {geometria.pontos.length
          ? "Toque num ponto para ver a data e o peso. Ponto de miolo claro: pesagem oficial. Ponto cheio e pequeno: peso do dia. "
          : "As pesagens aparecem aqui. "}
        {nota}
      </p>
    </Celula>
  );
}
