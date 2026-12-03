"use client";

import { useState } from "react";
import { AGUA_MAXIMA_ML, AGUA_PASSO_ML } from "@/lib/meta/estado-do-dia";
import { formatarLitros } from "@/lib/meta/formato";
import { fracaoDaMeta } from "@/lib/meta/totais";
import { BarraProgresso } from "../../ui/BarraProgresso";
import { Botao } from "../../ui/Botao";
import { Campo } from "../../ui/Campo";
import s from "./Hoje.module.css";

/**
 * Água do dia: "+ 250 ml" soma, tocar no número corrige o total (em ml) e "Desfazer" tira o último
 * acréscimo ou devolve a última correção.
 */
export function AguaDoDia({
  aguaMl,
  metaMl,
  historico,
  aoSomar,
  aoCorrigir,
  aoDesfazer,
}: {
  aguaMl: number;
  metaMl: number;
  historico: number[];
  aoSomar: () => void;
  aoCorrigir: (ml: number) => void;
  aoDesfazer: () => void;
}) {
  const [corrigindo, setCorrigindo] = useState(false);
  const [texto, setTexto] = useState("");
  const [invalido, setInvalido] = useState(false);
  const ultima = historico.at(-1);

  function abrirCorrecao() {
    setTexto(String(aguaMl));
    setInvalido(false);
    setCorrigindo(true);
  }

  function confirmar(e: React.FormEvent) {
    e.preventDefault();
    const ml = Number(texto.trim());
    if (!/^\d{1,5}$/.test(texto.trim()) || ml > AGUA_MAXIMA_ML) {
      setInvalido(true);
      return;
    }
    setCorrigindo(false);
    if (ml !== aguaMl) aoCorrigir(ml);
  }

  return (
    <section className={s.aguaTopo} aria-labelledby="agua-titulo">
      <div className={s.aguaLinha}>
        <div>
          <h3 id="agua-titulo" className={s.rotulo}>
            Água
          </h3>
          {corrigindo ? (
            <form
              className={s.aguaCorrigir}
              onSubmit={confirmar}
              onReset={() => setCorrigindo(false)}
            >
              <label className="sr-only" htmlFor="agua-total">
                Total de água do dia em mililitros
              </label>
              <Campo
                id="agua-total"
                inputMode="numeric"
                autoFocus
                value={texto}
                onChange={(e) => {
                  setTexto(e.target.value);
                  setInvalido(false);
                }}
                aria-invalid={invalido}
                aria-describedby={invalido ? "agua-erro" : undefined}
              />
              <Botao type="submit" variante="secundario">
                Salvar
              </Botao>
              {invalido && (
                <p
                  id="agua-erro"
                  role="alert"
                  className={s.erroTexto}
                  style={{ gridColumn: "1 / -1" }}
                >
                  Use um total de 0 a {AGUA_MAXIMA_ML.toLocaleString("pt-BR")} ml.
                </p>
              )}
            </form>
          ) : (
            <div className={s.aguaValor}>
              <button
                type="button"
                className={s.aguaNumero}
                onClick={abrirCorrecao}
                aria-label={`Água do dia: ${formatarLitros(aguaMl)} litros. Tocar para corrigir.`}
              >
                {formatarLitros(aguaMl)}
              </button>
              <span className={s.aguaMeta}>de {formatarLitros(metaMl, 1)} L</span>
            </div>
          )}
        </div>
        <Botao onClick={aoSomar}>+ {AGUA_PASSO_ML} ml</Botao>
      </div>
      <div className={s.aguaBarra}>
        <BarraProgresso valor={fracaoDaMeta(aguaMl, metaMl)} rotulo="Água do dia" />
      </div>
      <div className={s.aguaRodape}>
        <Botao
          variante="texto"
          pequeno
          className={s.desfazer}
          onClick={aoDesfazer}
          disabled={ultima === undefined}
          aria-label={
            ultima === undefined
              ? "Desfazer o último registro de água"
              : ultima > 0
                ? `Desfazer o último acréscimo de ${ultima} ml`
                : `Desfazer a última correção de ${ultima} ml`
          }
        >
          Desfazer
        </Botao>
      </div>
    </section>
  );
}
