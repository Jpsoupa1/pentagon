import Link from "next/link";
import { refeicaoDoPlano, perfilDaApi } from "@/lib/meta/adaptadores";
import { formatarData, formatarHora, formatarItem, formatarKcal } from "@/lib/meta/formato";
import { metaDoDia, totaisDoDia } from "@/lib/meta/totais";
import type { DietaApi } from "@/lib/meta-api";
import { hojeLocal } from "@/lib/tempo";
import { sugestaoParaAjuste } from "@/server/meta/sugestao-dieta";
import { Icone } from "../../shell/icones";
import { Vidro } from "../../ui/Vidro";
import s from "./Dieta.module.css";
import m from "./Meta.module.css";

const g = (n: number) => Math.round(n);

/** O plano alimentar: total do dia contra a meta (com o ajuste aplicado) e um cartão por refeição. */
export function PlanoDaDieta({ dieta }: { dieta: DietaApi }) {
  const ativas = dieta.refeicoes.filter((r) => r.ativo);
  const total = totaisDoDia(
    ativas.map(refeicaoDoPlano),
    ativas.map((r) => r.id),
  );
  const meta = metaDoDia(perfilDaApi(dieta.perfil));

  return (
    <div className={m.meta}>
      <Vidro as="section" className={s.total} aria-labelledby="total-do-plano">
        <div className={s.totalCabeca}>
          <h2 id="total-do-plano" className={s.titulo}>
            Total do plano
          </h2>
          <span className={s.apoio}>meta entre parênteses</span>
        </div>
        <div className={s.numeros}>
          <div className={s.numero}>
            <b>{formatarKcal(total.kcal)}</b>
            <span>kcal ({formatarKcal(meta.kcal)})</span>
          </div>
          <div className={s.numero}>
            <b>{g(total.proteinaG)} g</b>
            <span>prot. ({g(meta.proteinaG)})</span>
          </div>
          <div className={s.numero}>
            <b>{g(total.carboG)} g</b>
            <span>carb. ({g(meta.carboG)})</span>
          </div>
          <div className={s.numero}>
            <b>{g(total.gorduraG)} g</b>
            <span>gord. ({g(meta.gorduraG)})</span>
          </div>
        </div>
        <p className={s.apoio}>
          Valores por refeição calculados pela TACO, 4ª edição. Leite integral e whey usam o rótulo
          médio.
        </p>
      </Vidro>

      {dieta.ajustes_aplicados.length > 0 && (
        <section className={s.ajustes} aria-labelledby="ajustes-aplicados">
          <h2 id="ajustes-aplicados" className={s.ajustesTitulo}>
            Ajustes de calorias aplicados
          </h2>
          <ul className={s.ajustesLista}>
            {dieta.ajustes_aplicados.map((a) => (
              <Vidro as="li" key={a.id} className={s.ajuste}>
                <b>
                  {a.tipo === "somar" ? "Somar" : "Tirar"} {formatarKcal(a.kcal)} kcal e {a.carbo_g}{" "}
                  g de carboidrato
                </b>
                <span className={s.apoio}>
                  Aplicado em{" "}
                  {formatarData(a.decidido_em ? hojeLocal(new Date(a.decidido_em)) : a.data, true)}
                </span>
                <p>{sugestaoParaAjuste(a).texto}</p>
              </Vidro>
            ))}
          </ul>
        </section>
      )}

      <ul className={s.refeicoes}>
        {dieta.refeicoes.map((r) => (
          <Vidro as="li" key={r.id} className={s.refeicao}>
            <div className={s.refeicaoTopo}>
              <h2 className={s.refeicaoNome}>{r.nome}</h2>
              <span className={s.refeicaoHora}>{formatarHora(r.horario)}</span>
            </div>
            <div className={s.chips}>
              <span className={`${s.chip} ${s.chipKcal}`}>{formatarKcal(r.kcal)} kcal</span>
              <span className={s.chip}>P {g(r.proteina_g)} g</span>
              <span className={s.chip}>C {g(r.carbo_g)} g</span>
              <span className={s.chip}>G {g(r.gordura_g)} g</span>
            </div>
            <p className={s.itens}>{r.itens.map(formatarItem).join(", ")}</p>
            {r.substituicoes.length > 0 && (
              <div className={s.trocas}>
                <Icone nome="troca" tamanho={16} strokeWidth={2.2} />
                <ul aria-label={`Substituições, ${r.nome}`}>
                  {r.substituicoes.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
          </Vidro>
        ))}
      </ul>

      <Link href="/ajustes#plano-da-meta" className={s.trocarPlano}>
        Trocar o plano
      </Link>
    </div>
  );
}
