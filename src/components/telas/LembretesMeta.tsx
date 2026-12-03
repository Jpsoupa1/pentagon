"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { enviar } from "@/lib/cliente/api";
import { periodoDoHorario, type Periodo } from "@/lib/lembretes-periodo";
import type { LembreteMetaApi } from "@/lib/meta-api";
import { Interruptor } from "../ui/Interruptor";
import s from "./Lembretes.module.css";

type Mudanca = { ativo?: boolean; horario?: string };

/** Corpo do PATCH de /api/meta/lembretes para o lembrete `l` (o servidor valida e confere o dono). */
function corpoDaMudanca(l: LembreteMetaApi, m: Mudanca) {
  if (l.alvo === "refeicao") return { alvo: l.alvo, id: l.id, ...m };
  if (l.alvo === "treino") return { alvo: l.alvo, letra: l.id, ativo: m.ativo };
  return { alvo: l.alvo, ...m };
}

/**
 * Linhas (<li>) dos lembretes da Meta de um período: liga e desliga cada um e ajusta o horário.
 * Grava no servidor a cada mudança. A lista inteira vem em `inicial` e o período filtra o que
 * aparece; quem usa renomeia a `key` quando `inicial` muda, para o estado acompanhar o servidor.
 */
export function LinhasLembretesMeta({
  inicial,
  periodo,
}: {
  inicial: LembreteMetaApi[];
  /** Só os lembretes deste período aparecem nas linhas. */
  periodo: Periodo;
}) {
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
      {lista
        .filter((l) => periodoDoHorario(l.horario) === periodo)
        .map((l) => {
          const nome = `${l.rotulo} ${l.quando}`;
          return (
            <li key={`${l.alvo}:${l.id ?? ""}`} className={s.linha}>
              {l.horario_editavel ? (
                <input
                  type="time"
                  required
                  value={l.horario}
                  aria-label={`Horário: ${nome}`}
                  className={s.horaCampo}
                  onChange={(e) => e.target.value && mudar(l, { horario: e.target.value })}
                />
              ) : (
                <span className={s.hora}>{l.horario}</span>
              )}
              <span className={s.texto}>
                <span className={s.titulo}>{l.rotulo}</span>
                <span className={s.repeticao}>{l.quando}</span>
              </span>
              <span className={s.fim}>
                <Interruptor
                  ligado={l.ativo}
                  aoMudar={(ativo) => mudar(l, { ativo })}
                  aria-label={`Lembrete: ${nome}`}
                />
              </span>
            </li>
          );
        })}
      {erro && (
        <li role="alert" className={s.erro}>
          {erro}
        </li>
      )}
    </>
  );
}
