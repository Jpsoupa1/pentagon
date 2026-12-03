"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { enviar } from "@/lib/cliente/api";
import { CaixaSelecao } from "../ui/CaixaSelecao";
import { BotaoApagar } from "./Acoes";
import s from "./Lembretes.module.css";

export type LembreteCliente = {
  id: string;
  texto: string;
  /** "HH:MM" no fuso do dono. */
  horario: string;
  /** "hoje" ou a data curta, já formatada. */
  dia: string;
  /** "todo dia", "toda semana"... ou vazio quando não repete. */
  repete: string;
  concluido: boolean;
  atrasado?: boolean;
};

/**
 * Linhas (<li>) de lembretes do usuário. Quem usa põe dentro de uma ListaAgrupada, para que os
 * lembretes da Meta (LembretesMeta) caiam na mesma célula do período.
 */
export function LinhasLembretes({
  lembretes,
  apagavel,
}: {
  lembretes: LembreteCliente[];
  apagavel?: boolean;
}) {
  const router = useRouter();
  const [, iniciar] = useTransition();
  const [lista, marcar] = useOptimistic(
    lembretes,
    (atual, { id, concluido }: { id: string; concluido: boolean }) =>
      atual.map((l) => (l.id === id ? { ...l, concluido } : l)),
  );

  function alternar(id: string, concluido: boolean) {
    iniciar(async () => {
      marcar({ id, concluido });
      await enviar("PATCH", `/api/lembretes/${id}`, { concluido });
      router.refresh();
    });
  }

  return lista.map((l) => (
    <li key={l.id} className={s.linha}>
      <span className={s.hora}>{l.horario}</span>
      <div className={s.texto}>
        <CaixaSelecao checked={l.concluido} onChange={(e) => alternar(l.id, e.target.checked)}>
          <span className={s.titulo}>{l.texto}</span>
          <span className={`${s.repeticao} ${l.atrasado ? s.atrasado : ""}`}>
            {[l.atrasado && "atrasado", l.dia, l.repete].filter(Boolean).join(" · ")}
          </span>
        </CaixaSelecao>
      </div>
      {apagavel && (
        <span className={s.fim}>
          <BotaoApagar url={`/api/lembretes/${l.id}`} rotulo={`Apagar lembrete ${l.texto}`} />
        </span>
      )}
    </li>
  ));
}
