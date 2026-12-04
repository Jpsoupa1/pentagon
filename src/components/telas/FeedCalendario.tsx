"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviar } from "@/lib/cliente/api";
import { Botao } from "../ui/Botao";
import { Campo } from "../ui/Campo";
import a from "./ajustes/Ajustes.module.css";

/** Endereço webcal:// do feed, com copiar, gerar novo e revogar, e o passo a passo do iPhone. */
export function FeedCalendario({ token, host }: { token: string | null; host: string }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const endereco = token ? `webcal://${host}/api/calendario/${token}.ics` : null;

  async function gerar() {
    setOcupado(true);
    const r = await enviar("POST", "/api/calendario/token");
    setOcupado(false);
    setMsg(r.ok ? "Endereço novo gerado. O anterior parou de funcionar." : r.erro);
    router.refresh();
  }
  async function revogar() {
    setOcupado(true);
    await enviar("DELETE", "/api/calendario/token");
    setOcupado(false);
    setMsg("Endereço revogado. Calendários assinados param de atualizar.");
    router.refresh();
  }
  async function copiar() {
    if (!endereco) return;
    try {
      await navigator.clipboard.writeText(endereco);
      setMsg("Endereço copiado.");
    } catch {
      setMsg("Não deu para copiar. Selecione o endereço e copie manualmente.");
    }
  }

  return (
    <div className={a.pilha}>
      {endereco ? (
        <>
          <label className={a.campo}>
            <span className={a.rotulo}>Endereço do calendário</span>
            <Campo
              readOnly
              value={endereco}
              className={a.entrada}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <div className={a.acoes}>
            <Botao onClick={copiar}>Copiar endereço</Botao>
            <Botao variante="secundario" onClick={gerar} disabled={ocupado}>
              Gerar novo endereço
            </Botao>
            <Botao variante="fantasma" onClick={revogar} disabled={ocupado}>
              Revogar
            </Botao>
          </div>
        </>
      ) : (
        <div>
          <Botao onClick={gerar} disabled={ocupado}>
            Gerar endereço do calendário
          </Botao>
        </div>
      )}
      {msg && (
        <p role="status" className={a.nota}>
          {msg}
        </p>
      )}
      <details className={a.detalhes}>
        <summary>Como assinar no iPhone</summary>
        <ol className={a.passos}>
          <li>Toque em Copiar endereço.</li>
          <li>
            Abra Ajustes → Apps → Calendário → Contas de Calendário → Adicionar Conta → Outra →
            Adicionar Calendário Assinado.
          </li>
          <li>Cole o endereço e toque em Seguinte.</li>
          <li>
            <strong>Desligue “Remover Alertas”</strong>, senão o iPhone apaga os avisos de cada
            sessão. Salve.
          </li>
          <li>
            Para ver na tela bloqueada: toque e segure a tela bloqueada → Personalizar → Tela
            Bloqueada → toque na área de widgets → Calendário → “Próximo evento”.
          </li>
          <li>
            Mudou um horário aqui? O calendário atualiza sozinho (o iPhone busca de tempos em
            tempos).
          </li>
        </ol>
      </details>
    </div>
  );
}
