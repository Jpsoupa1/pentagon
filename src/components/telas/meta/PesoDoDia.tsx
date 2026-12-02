"use client";

import { useState } from "react";
import { lerDecimal, PESO_MAX_KG, PESO_MIN_KG, pesoDentroDaFaixa } from "@/lib/meta/entrada";
import { formatarKg } from "@/lib/meta/formato";
import { Vidro } from "../../ui/Vidro";
import s from "./Hoje.module.css";

/**
 * Peso de hoje, opcional. Salva ao sair do campo ou com Enter; campo em branco apaga o peso do dia.
 * Não é pesagem oficial: só a pesagem da aba Progresso (ou da voz, na terça) entra na regra semanal.
 * `key` troca com o valor salvo, então uma recusa da API devolve o campo ao que valia.
 */
export function PesoDoDia({
  pesoKg,
  aoSalvar,
}: {
  pesoKg: number | null;
  aoSalvar: (kg: number | null) => void;
}) {
  const [invalido, setInvalido] = useState(false);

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
    <div>
      <Vidro className={s.peso}>
        <label htmlFor="peso-de-hoje" className={s.pesoRotulo}>
          Peso de hoje <span>(opcional)</span>
        </label>
        <input
          key={pesoKg ?? "vazio"}
          id="peso-de-hoje"
          className={`${s.campo} ${s.pesoCampo}`}
          inputMode="decimal"
          placeholder="kg"
          defaultValue={pesoKg === null ? "" : formatarKg(pesoKg)}
          aria-invalid={invalido}
          aria-describedby={invalido ? "peso-de-hoje-erro" : undefined}
          onBlur={(e) => salvar(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </Vidro>
      {invalido && (
        <p id="peso-de-hoje-erro" role="alert" className={s.pesoErro}>
          Use um peso de {PESO_MIN_KG} a {PESO_MAX_KG} kg, como 64,5.
        </p>
      )}
    </div>
  );
}
