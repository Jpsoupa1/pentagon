"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { enviar } from "@/lib/cliente/api";
import { useRelogio } from "@/lib/cliente/hooks";
import { duracaoTexto } from "@/lib/tempo";
import { Botao } from "../ui/Botao";
import { Celula } from "../ui/Lista";
import s from "./SessaoHoje.module.css";

export type SessaoHojeCliente = {
  id: string;
  rotulo: string;
  titulo: string;
  detalhe: string;
  minutos: number;
  feita: boolean;
};

const CHAVE = (id: string) => `pentagon:sessao-iniciada:${id}`;

const EVENTO = "pentagon:sessao-iniciada";

function lerInicio(id: string): string | null {
  try {
    return localStorage.getItem(CHAVE(id));
  } catch {
    return null;
  }
}

function gravarInicio(id: string, valor: number | null) {
  try {
    if (valor === null) localStorage.removeItem(CHAVE(id));
    else localStorage.setItem(CHAVE(id), String(valor));
  } catch {}
  window.dispatchEvent(new Event(EVENTO));
}

function assinar(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener("storage", avisar);
  };
}

/**
 * Célula da sessão do dia: Começar marca o início (neste aparelho), Concluir grava no banco.
 * `extra` traz as ações próprias da sessão (roteiro da revisão de sexta, anotar erro na prática).
 */
export function SessaoHoje({
  sessao,
  agoraServidor,
  extra,
}: {
  sessao: SessaoHojeCliente | null;
  agoraServidor: number;
  extra?: ReactNode;
}) {
  const router = useRouter();
  const agora = useRelogio(agoraServidor) ?? agoraServidor;
  const salvo = useSyncExternalStore(
    assinar,
    () => (sessao ? lerInicio(sessao.id) : null),
    () => null,
  );
  const inicio = salvo ? Number(salvo) : null;
  const [ocupado, setOcupado] = useState(false);

  if (!sessao) {
    return (
      <Celula className={s.celula} data-area="estudos" aria-labelledby="sessao-hoje">
        <span className={s.rotulo}>Sessão de hoje</span>
        <h2 id="sessao-hoje" className={s.titulo}>
          Sem sessão hoje.
        </h2>
        <p className={s.meta}>Aproveite para descansar ou adiantar a revisão.</p>
      </Celula>
    );
  }

  async function marcar(feita: boolean) {
    setOcupado(true);
    const r = await enviar("PATCH", `/api/estudos/sessoes/${sessao!.id}`, { feita });
    setOcupado(false);
    if (r.ok) {
      gravarInicio(sessao!.id, null);
      router.refresh();
    }
  }

  function comecar() {
    gravarInicio(sessao!.id, Date.now());
  }

  const decorrido = inicio ? Math.max(0, Math.floor((agora - inicio) / 60_000)) : 0;

  return (
    <Celula className={s.celula} data-area="estudos" aria-labelledby="sessao-hoje">
      <div className={s.topo}>
        <span className={s.rotulo}>{sessao.rotulo}</span>
        <span className={`${s.chip} mono`}>{duracaoTexto(sessao.minutos)}</span>
      </div>
      <h2 id="sessao-hoje" className={s.titulo}>
        {sessao.titulo}
      </h2>
      <p className={s.meta}>{sessao.detalhe}</p>
      {sessao.feita ? (
        <div className={s.acoes}>
          <span className={s.feita}>Sessão feita</span>
          <Botao variante="secundario" pequeno onClick={() => marcar(false)} disabled={ocupado}>
            Desfazer
          </Botao>
          {extra}
        </div>
      ) : inicio ? (
        <div className={s.acoes}>
          <span className={`${s.meta} mono`} role="timer">
            em andamento há {duracaoTexto(decorrido)}
          </span>
          <Botao className={s.acao} onClick={() => marcar(true)} disabled={ocupado}>
            Concluir
          </Botao>
          {extra}
        </div>
      ) : (
        <div className={s.acoes}>
          <Botao className={s.acao} onClick={comecar}>
            Começar
          </Botao>
          <Botao variante="secundario" onClick={() => marcar(true)} disabled={ocupado}>
            Já fiz
          </Botao>
          {extra}
        </div>
      )}
    </Celula>
  );
}
