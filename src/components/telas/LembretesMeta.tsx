"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { enviar } from "@/lib/cliente/api";
import type { LembreteMetaApi } from "@/lib/meta-api";
import { Interruptor } from "../ui/Interruptor";
import f from "../shell/Form.module.css";
import s from "../ui/Pagina.module.css";

type Mudanca = { ativo?: boolean; horario?: string };

/** Corpo do PATCH de /api/meta/lembretes para o lembrete `l` (o servidor valida e confere o dono). */
function corpoDaMudanca(l: LembreteMetaApi, m: Mudanca) {
  if (l.alvo === "refeicao") return { alvo: l.alvo, id: l.id, ...m };
  if (l.alvo === "treino") return { alvo: l.alvo, letra: l.id, ativo: m.ativo };
  return { alvo: l.alvo, ...m };
}

/** Lembretes da Meta: liga e desliga cada um e ajusta o horário. Grava no servidor a cada mudança. */
export function LembretesMeta({ inicial }: { inicial: LembreteMetaApi[] }) {
  const router = useRouter();
  const [, iniciar] = useTransition();
  const [lista, definir] = useState(inicial);
  const [erro, definirErro] = useState<string | null>(null);

  function mudar(l: LembreteMetaApi, m: Mudanca) {
    const antes = lista;
    definirErro(null);
    definir(lista.map((x) => (x === l ? { ...x, ...m } : x)));
    iniciar(async () => {
      const r = await enviar<{ lembretes: LembreteMetaApi[] }>(
        "PATCH",
        "/api/meta/lembretes",
        corpoDaMudanca(l, m),
        { semFila: true },
      );
      if (r.ok && r.dados) definir(r.dados.lembretes);
      else if (!r.ok) {
        definir(antes);
        definirErro(r.erro);
      }
      router.refresh();
    });
  }

  return (
    <>
      <ul className={s.lista}>
        {lista.map((l) => {
          const nome = `${l.rotulo} ${l.quando}`;
          return (
            <li
              key={`${l.alvo}:${l.id ?? ""}`}
              style={{ display: "flex", alignItems: "center", gap: 12 }}
            >
              <span style={{ flex: 1 }}>
                {l.rotulo} <span className={s.meta}>{l.quando}</span>
              </span>
              {l.horario_editavel ? (
                <input
                  type="time"
                  required
                  value={l.horario}
                  aria-label={`Horário: ${nome}`}
                  className={`${f.entrada} mono`}
                  style={{ width: "auto" }}
                  onChange={(e) => e.target.value && mudar(l, { horario: e.target.value })}
                />
              ) : (
                <span className={`${s.meta} mono`}>{l.horario}</span>
              )}
              <Interruptor
                ligado={l.ativo}
                aoMudar={(ativo) => mudar(l, { ativo })}
                aria-label={`Lembrete: ${nome}`}
              />
            </li>
          );
        })}
      </ul>
      {erro && (
        <p role="alert" className={s.meta}>
          {erro}
        </p>
      )}
    </>
  );
}
