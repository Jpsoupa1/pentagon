import type { ReactNode } from "react";
import { fracao, geometriaDosAneis, VIEWBOX_ANEL } from "./anel";
import s from "./Anel.module.css";

export type ItemAnel = {
  /** De 0 a 1. */
  valor: number;
  /** Cor do arco: um token (`var(--meta)`) ou uma cor CSS. */
  cor: string;
};

/**
 * Anéis concêntricos de progresso, de fora para dentro (Meta, Home).
 * O arco cresce ao entrar e quando o valor muda. `rotulo` descreve o valor para leitor de tela;
 * `children` fica no centro (texto curto).
 */
export function Anel({
  aneis,
  rotulo,
  tamanho = 76,
  children,
}: {
  aneis: ItemAnel[];
  rotulo: string;
  tamanho?: number;
  children?: ReactNode;
}) {
  const geometria = geometriaDosAneis(aneis.length);
  const centro = VIEWBOX_ANEL / 2;
  return (
    <div className={s.anel} style={{ width: tamanho, height: tamanho }}>
      <svg viewBox={`0 0 ${VIEWBOX_ANEL} ${VIEWBOX_ANEL}`} role="img" aria-label={rotulo}>
        {geometria.map(({ raio, espessura }, i) => {
          const v = fracao(aneis[i].valor);
          return (
            <g key={i}>
              <circle
                cx={centro}
                cy={centro}
                r={raio}
                fill="none"
                stroke="var(--trilho)"
                strokeWidth={espessura}
              />
              {v > 0 && (
                <circle
                  className={s.arco}
                  cx={centro}
                  cy={centro}
                  r={raio}
                  fill="none"
                  stroke={aneis[i].cor}
                  strokeWidth={espessura}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - v}
                  transform={`rotate(-90 ${centro} ${centro})`}
                />
              )}
            </g>
          );
        })}
      </svg>
      {children && <div className={s.centro}>{children}</div>}
    </div>
  );
}
