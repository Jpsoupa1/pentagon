"use client";

import { formatarHora, formatarKcal } from "@/lib/meta/formato";
import type { RefeicaoDoDiaApi } from "@/lib/meta-api";
import { Icone } from "../../shell/icones";
import { ListaAgrupada } from "../../ui/Lista";
import s from "./Hoje.module.css";

/**
 * As refeições do dia numa lista agrupada: a linha inteira é o botão e tocar marca ou desmarca
 * (a tela muda na hora, a API confirma). O `aria-pressed` fica no botão, que a Linha da lista não expõe.
 */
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
    <section aria-labelledby="refeicoes-titulo">
      <div className={s.secaoCabeca}>
        <h2 id="refeicoes-titulo" className={s.secaoTitulo}>
          Refeições
        </h2>
        <span className={s.contagem}>
          {refeicoes.filter((r) => marcadas.has(r.id)).length} de {total}
        </span>
      </div>
      <ListaAgrupada>
        {refeicoes.map((r) => {
          const feito = marcadas.has(r.id);
          return (
            <li key={r.id} className={s.refeicao}>
              <button
                type="button"
                className={s.refeicaoBotao}
                aria-pressed={feito}
                onClick={() => aoAlternar(r.id, !feito)}
              >
                <span className={s.check} aria-hidden>
                  {feito && <Icone nome="check" tamanho={15} strokeWidth={3} />}
                </span>
                <span className={s.refeicaoTexto}>
                  <span>{r.nome}</span>
                  <span className={s.refeicaoSub}>
                    {formatarHora(r.horario)} · {formatarKcal(r.kcal)} kcal · P{" "}
                    {Math.round(r.proteina_g)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ListaAgrupada>
    </section>
  );
}
