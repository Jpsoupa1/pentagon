"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviar } from "@/lib/cliente/api";
import { formatarData, formatarKg } from "@/lib/meta/formato";
import type { PesagemApi } from "@/lib/meta-api";
import { Vidro } from "../../ui/Vidro";
import s from "./Progresso.module.css";

/** As últimas pesagens, com Apagar para corrigir um lançamento errado (a regra semanal recalcula na próxima). */
export function PesagensRecentes({ pesagens }: { pesagens: PesagemApi[] }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const recentes = [...pesagens].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 10);
  if (recentes.length === 0) return null;

  async function apagar(p: PesagemApi) {
    setErro(null);
    const r = await enviar("DELETE", `/api/meta/pesagens/${p.id}`, undefined, { semFila: true });
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    router.refresh();
  }

  return (
    <Vidro as="section" className={s.medidas} aria-labelledby="pesagens-titulo">
      <details className={s.detalhes}>
        <summary id="pesagens-titulo">Pesagens registradas</summary>
        <ul className={s.lista}>
          {recentes.map((p) => (
            <li key={p.id} className={s.itemLista}>
              <span>
                {formatarData(p.data, true)} · {formatarKg(p.peso_kg)} kg ·{" "}
                {p.oficial ? "oficial" : "peso do dia"}
              </span>
              <button
                type="button"
                className={s.apagar}
                onClick={() => apagar(p)}
                aria-label={`Apagar a pesagem de ${formatarKg(p.peso_kg)} kg em ${formatarData(p.data, true)}`}
              >
                Apagar
              </button>
            </li>
          ))}
        </ul>
        {erro && (
          <p role="alert" className={s.erro}>
            {erro}
          </p>
        )}
      </details>
    </Vidro>
  );
}
