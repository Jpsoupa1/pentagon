"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { enviar } from "@/lib/cliente/api";
import { CaixaSelecao } from "../ui/CaixaSelecao";
import { ListaAgrupada } from "../ui/Lista";
import s from "./ListaSessoes.module.css";

export type SessaoCliente = { id: string; rotulo: string; texto: string; feita: boolean };

/** Sessões da trilha em lista agrupada com check circular; marcar sincroniza com os outros aparelhos. */
export function ListaSessoes({ sessoes }: { sessoes: SessaoCliente[] }) {
  const router = useRouter();
  const [, iniciar] = useTransition();
  const [lista, marcar] = useOptimistic(
    sessoes,
    (atual, { id, feita }: { id: string; feita: boolean }) =>
      atual.map((x) => (x.id === id ? { ...x, feita } : x)),
  );
  return (
    <ListaAgrupada>
      {lista.map((x) => (
        <li key={x.id} className={s.item}>
          <CaixaSelecao
            area="estudos"
            checked={x.feita}
            onChange={(e) => {
              const feita = e.target.checked;
              iniciar(async () => {
                marcar({ id: x.id, feita });
                await enviar("PATCH", `/api/estudos/sessoes/${x.id}`, { feita });
                router.refresh();
              });
            }}
          >
            <span className={s.rotulo}>{x.rotulo}</span> <span className={s.texto}>{x.texto}</span>
          </CaixaSelecao>
        </li>
      ))}
    </ListaAgrupada>
  );
}
