"use client";

import { useId, useState } from "react";
import { lerDecimal, PESO_MAX_KG, PESO_MIN_KG, pesoDentroDaFaixa } from "@/lib/meta/entrada";
import { formatarKg } from "@/lib/meta/formato";
import { Campo } from "../../ui/Campo";
import { Linha } from "../../ui/Lista";
import s from "./Hoje.module.css";

/**
 * Peso de hoje, opcional, como linha de formulário com o campo à direita. Salva ao sair do campo ou
 * com Enter; campo em branco apaga o peso do dia. Não é pesagem oficial: só a pesagem da aba
 * Progresso (ou da voz, na terça) entra na regra semanal. Vai dentro da lista da célula de água.
 * O texto acompanha o valor salvo (sem `key`, para o campo não remontar): uma recusa da API, que
 * desfaz o valor, devolve o campo ao que valia.
 */
export function PesoDoDia({
  pesoKg,
  aoSalvar,
}: {
  pesoKg: number | null;
  aoSalvar: (kg: number | null) => void;
}) {
  const id = useId();
  const [invalido, setInvalido] = useState(false);
  const [texto, setTexto] = useState(pesoKg === null ? "" : formatarKg(pesoKg));
  const [pesoVisto, setPesoVisto] = useState(pesoKg);
  if (pesoVisto !== pesoKg) {
    setPesoVisto(pesoKg);
    setTexto(pesoKg === null ? "" : formatarKg(pesoKg));
    setInvalido(false);
  }

  function salvar(texto: string) {
    const leitura = lerDecimal(texto);
    if (
      leitura.tipo === "invalido" ||
      (leitura.tipo === "valor" && !pesoDentroDaFaixa(leitura.valor))
    ) {
      setInvalido(true);
      return;
    }
    setInvalido(false);
    const novo = leitura.tipo === "valor" ? leitura.valor : null;
    if (novo !== pesoKg) aoSalvar(novo);
  }

  return (
    <>
      <Linha
        titulo={<span id={`${id}-rotulo`}>Peso de hoje</span>}
        fim={
          <span className={s.pesoFim}>
            <Campo
              linha
              inputMode="decimal"
              placeholder="kg"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              aria-labelledby={`${id}-rotulo`}
              aria-invalid={invalido}
              aria-describedby={invalido ? `${id}-erro` : undefined}
              onBlur={(e) => salvar(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
          </span>
        }
      />
      {invalido && (
        <li id={`${id}-erro`} role="alert" className={s.erroLinha}>
          Use um peso de {PESO_MIN_KG} a {PESO_MAX_KG} kg, como 64,5.
        </li>
      )}
    </>
  );
}
