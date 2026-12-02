"use client";

import { formatarHora, formatarItem, formatarKcal } from "@/lib/meta/formato";
import type { RefeicaoDoDiaApi } from "@/lib/meta-api";
import { Icone } from "../../shell/icones";
import s from "./Hoje.module.css";

/** As refeições do dia como botões: tocar marca ou desmarca (a tela muda na hora, a API confirma). */
export function RefeicoesDoDia({
  refeicoes,
  feitas,
  aoAlternar,
}: {
  refeicoes: RefeicaoDoDiaApi[];
  feitas: string[];
  aoAlternar: (id: string, feito: boolean) => void;
}) {
  const marcadas = new Set(feitas);
  const total = refeicoes.length;
  return (
    <section className={s.secao} aria-labelledby="refeicoes-titulo">
      <div className={s.secaoCabeca}>
        <h2 id="refeicoes-titulo" className={s.titulo}>
          Refeições
        </h2>
        <span className={s.contagem}>
          {refeicoes.filter((r) => marcadas.has(r.id)).length} de {total}
        </span>
      </div>
      <ul className={s.refeicoes}>
        {refeicoes.map((r) => {
          const feito = marcadas.has(r.id);
          return (
            <li key={r.id}>
              <button
                type="button"
                className={`vidro-regular toque ${s.refeicao}`}
                aria-pressed={feito}
                onClick={() => aoAlternar(r.id, !feito)}
              >
                <span className={s.bolinha} aria-hidden>
                  {feito && <Icone nome="check" tamanho={16} strokeWidth={3} />}
                </span>
                <span className={s.refeicaoTexto}>
                  <span className={s.refeicaoTopo}>
                    <span className={s.refeicaoNome}>{r.nome}</span>
                    <span className={s.refeicaoHora}>{formatarHora(r.horario)}</span>
                  </span>
                  <span className={s.refeicaoItens}>{r.itens.map(formatarItem).join(", ")}</span>
                  <span className={s.refeicaoMacros}>
                    {formatarKcal(r.kcal)} kcal · P {Math.round(r.proteina_g)} · C{" "}
                    {Math.round(r.carbo_g)} · G {Math.round(r.gordura_g)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
