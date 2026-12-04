"use client";

import { useState } from "react";
import {
  GEOMETRIA,
  pontoDoEixo,
  pontosDaGrade,
  pontosDoPoligono,
  type ResultadoPentagono,
} from "@/lib/pentagono-dia";
import { FolhaSeuDia } from "./FolhaSeuDia";
import s from "./CartaoPentagono.module.css";

/** Posição e âncora dos rótulos, fora da grade (mesmos valores do mockup GlassHome). */
const ROTULOS = [
  { x: 150, y: 32, ancora: "middle" },
  { x: 256, y: 110, ancora: "start" },
  { x: 212, y: 250, ancora: "middle" },
  { x: 88, y: 250, ancora: "middle" },
  { x: 44, y: 110, ancora: "end" },
] as const;

const GRADE_OPACIDADE = ["grade1", "grade2", "grade3"] as const;

/** O texto do SVG para leitor de tela: cada área e o valor dela. */
export function descricaoDoPentagono({ eixos }: ResultadoPentagono) {
  const partes = eixos.map((e) =>
    e.ativo ? `${e.nome} ${Math.round(e.v * 100)}%` : `${e.nome} inativo`,
  );
  return `Pentágono do dia: ${partes.join(", ")}`;
}

/**
 * O cartão do pentágono do dia (a assinatura do Pentagon): fundo --hero nos dois temas, a porcentagem
 * do dia, o desenho dos cinco eixos e uma linha de resumo. Tocar nele abre a folha "Seu dia".
 */
export function CartaoPentagono({ resultado }: { resultado: ResultadoPentagono }) {
  const [aberta, setAberta] = useState(false);
  const valores = resultado.eixos.map((e) => (e.ativo ? e.v : 0));
  const grade = pontosDaGrade();

  return (
    <>
      {/* O clique no cartão é conveniência de mouse e toque; o controle acessível é o botão. */}
      <section className={s.cartao} aria-labelledby="seu-dia" onClick={() => setAberta(true)}>
        <div className={s.topo}>
          <div>
            <span id="seu-dia" className={s.titulo}>
              Seu dia
            </span>
            <div className={s.numero}>{resultado.porcentagem}%</div>
          </div>
          <button
            type="button"
            className={`glass glass--on-dark toque ${s.detalhes}`}
            aria-label="Detalhes do dia"
            aria-haspopup="dialog"
            onClick={(e) => {
              e.stopPropagation();
              setAberta(true);
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M8 16L16 8M10 8h6v6" />
            </svg>
          </button>
        </div>
        <svg
          className={s.grafico}
          viewBox={GEOMETRIA.viewBox}
          role="img"
          aria-label={descricaoDoPentagono(resultado)}
        >
          {grade.map((pontos, i) => (
            <polygon
              key={pontos}
              points={pontos}
              className={`${s.grade} ${s[GRADE_OPACIDADE[i]]}`}
            />
          ))}
          <path
            className={s.eixoLinha}
            d={resultado.eixos
              .map((_, i) => `M${GEOMETRIA.cx} ${GEOMETRIA.cy}L${pontoDoEixo(i, 1).join(" ")}`)
              .join("")}
          />
          <g className={s.entrada}>
            <polygon points={pontosDoPoligono(valores)} className={s.forma} />
            {resultado.eixos.map((e, i) => {
              const [cx, cy] = pontoDoEixo(i, valores[i]);
              return (
                <circle
                  key={e.id}
                  cx={cx}
                  cy={cy}
                  r={5.5}
                  className={e.ativo ? s.ponto : s.pontoInativo}
                  data-eixo={e.id}
                />
              );
            })}
          </g>
          <g className={s.rotulos}>
            {resultado.eixos.map((e, i) => (
              <text
                key={e.id}
                x={ROTULOS[i].x}
                y={ROTULOS[i].y}
                textAnchor={ROTULOS[i].ancora}
                className={e.ativo ? undefined : s.rotuloInativo}
              >
                {e.nome}
              </text>
            ))}
          </g>
        </svg>
        <div className={s.resumo}>
          <span>{resultado.resumo.esquerda}</span>
          <span>{resultado.resumo.direita}</span>
        </div>
      </section>
      <FolhaSeuDia aberta={aberta} aoFechar={() => setAberta(false)} resultado={resultado} />
    </>
  );
}
