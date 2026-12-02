"use client";

import { useState, useTransition } from "react";
import { Icone } from "@/components/shell/icones";
import { Botao } from "@/components/ui/Botao";
import { FolhaInferior } from "@/components/ui/FolhaInferior";
import f from "@/components/shell/Form.module.css";
import { contarPendentes, esvaziarFila, limparDadosLocais } from "@/lib/cliente/fila";

/**
 * Envia o que está na fila, apaga o que o aparelho guarda da conta (caches e fila) e só então
 * encerra a sessão. Se ainda sobra alteração sem enviar (sem conexão), pede confirmação antes de perdê-la.
 */
export function BotaoSair({ sair }: { sair: () => Promise<void> }) {
  const [saindo, iniciar] = useTransition();
  const [pendentes, setPendentes] = useState(0);

  const encerrar = async () => {
    await limparDadosLocais();
    await sair();
  };

  const tentar = () =>
    iniciar(async () => {
      if (await esvaziarFila()) return encerrar();
      setPendentes(await contarPendentes());
    });

  return (
    <>
      <Botao type="button" variante="secundario" disabled={saindo} onClick={tentar}>
        <Icone nome="sair" tamanho={18} /> Sair
      </Botao>
      <FolhaInferior aberta={pendentes > 0} aoFechar={() => setPendentes(0)} titulo="Sair da conta">
        <div className={f.form}>
          <p>
            {pendentes === 1
              ? "1 alteração ainda não foi enviada. Sair agora apaga essa alteração."
              : `${pendentes} alterações ainda não foram enviadas. Sair agora apaga essas alterações.`}
          </p>
          <Botao type="button" largo variante="secundario" onClick={() => setPendentes(0)}>
            Cancelar
          </Botao>
          <Botao type="button" largo disabled={saindo} onClick={() => iniciar(encerrar)}>
            Sair mesmo assim
          </Botao>
        </div>
      </FolhaInferior>
    </>
  );
}
