import { refeicaoDoPlano, perfilDaApi } from "@/lib/meta/adaptadores";
import { formatarData, formatarHora, formatarItem, formatarKcal } from "@/lib/meta/formato";
import { metaDoDia, totaisDoDia } from "@/lib/meta/totais";
import type { DietaApi } from "@/lib/meta-api";
import { hojeLocal } from "@/lib/tempo";
import { sugestaoParaAjuste } from "@/server/meta/sugestao-dieta";
import { Icone } from "../../shell/icones";
import { CabecalhoSecao, Celula, ListaAgrupada, RodapeSecao } from "../../ui/Lista";
import s from "./Dieta.module.css";
import m from "./Meta.module.css";

const g = (n: number) => Math.round(n);

/** O plano alimentar: total do dia contra a meta (com o ajuste aplicado) e uma célula por refeição. */
export function PlanoDaDieta({ dieta }: { dieta: DietaApi }) {
  const ativas = dieta.refeicoes.filter((r) => r.ativo);
  const total = totaisDoDia(
    ativas.map(refeicaoDoPlano),
    ativas.map((r) => r.id),
  );
  const meta = metaDoDia(perfilDaApi(dieta.perfil));
  const numeros = [
    { valor: formatarKcal(total.kcal), rotulo: "kcal", meta: formatarKcal(meta.kcal) },
    { valor: `${g(total.proteinaG)} g`, rotulo: "prot.", meta: `${g(meta.proteinaG)} g` },
    { valor: `${g(total.carboG)} g`, rotulo: "carb.", meta: `${g(meta.carboG)} g` },
    { valor: `${g(total.gorduraG)} g`, rotulo: "gord.", meta: `${g(meta.gorduraG)} g` },
  ];

  return (
    <div className={m.meta}>
      <section aria-labelledby="total-do-plano">
        <Celula className={s.total}>
          <h2 id="total-do-plano" className={s.titulo}>
            Total do plano
          </h2>
          <div className={s.numeros}>
            {numeros.map((n) => (
              <div key={n.rotulo} className={s.numero}>
                <b>{n.valor}</b>
                <span>{n.rotulo}</span>
                <small>meta {n.meta}</small>
              </div>
            ))}
          </div>
        </Celula>
        <RodapeSecao>
          Valores por refeição calculados pela TACO, 4ª edição. Leite integral e whey usam o rótulo
          médio.
        </RodapeSecao>
      </section>

      {dieta.ajustes_aplicados.length > 0 && (
        <section aria-labelledby="ajustes-aplicados">
          <CabecalhoSecao
            titulo={<span id="ajustes-aplicados">Ajustes de calorias aplicados</span>}
            nivel={2}
          />
          <ListaAgrupada>
            {dieta.ajustes_aplicados.map((a) => (
              <li key={a.id} className={s.ajuste}>
                <span className={s.ajusteIcone} aria-hidden>
                  <Icone
                    nome={a.tipo === "somar" ? "mais" : "menos"}
                    tamanho={20}
                    strokeWidth={2.2}
                  />
                </span>
                <div className={s.ajusteTexto}>
                  <b>
                    {a.tipo === "somar" ? "Somar" : "Tirar"} {formatarKcal(a.kcal)} kcal e{" "}
                    {a.carbo_g} g de carboidrato
                  </b>
                  <span className={s.apoio}>
                    Aplicado em{" "}
                    {formatarData(
                      a.decidido_em ? hojeLocal(new Date(a.decidido_em)) : a.data,
                      true,
                    )}
                  </span>
                  <p>{sugestaoParaAjuste(a).texto}</p>
                </div>
              </li>
            ))}
          </ListaAgrupada>
        </section>
      )}

      <ul className={s.refeicoes}>
        {dieta.refeicoes.map((r) => (
          <li key={r.id} className={s.refeicao}>
            <div className={s.refeicaoTopo}>
              <h2 className={s.refeicaoNome}>{r.nome}</h2>
              <span className={s.refeicaoHora}>{formatarHora(r.horario)}</span>
            </div>
            <p className={s.macros}>
              {formatarKcal(r.kcal)} kcal · P {g(r.proteina_g)} · C {g(r.carbo_g)} · G{" "}
              {g(r.gordura_g)}
            </p>
            <p className={s.itens}>{r.itens.map(formatarItem).join(", ")}</p>
            {r.substituicoes.length > 0 && (
              <>
                <div className={s.separador} />
                <div className={s.trocas}>
                  <Icone nome="troca" tamanho={18} strokeWidth={2} />
                  <div>
                    <span className={s.trocasRotulo}>Trocas</span>
                    <ul aria-label={`Substituições, ${r.nome}`}>
                      {r.substituicoes.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
