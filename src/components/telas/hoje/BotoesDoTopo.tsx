"use client";

import { Icone } from "../../shell/icones";
import { useNovoItem } from "../../shell/NovoItemProvider";
import { Botao, BotaoLink } from "../../ui/Botao";

/** Os dois botões do grupo de vidro do topo da Home: Lembretes e Novo. */
export function BotoesDoTopo() {
  const { abrir } = useNovoItem();
  return (
    <>
      <BotaoLink href="/lembretes" variante="iconePlano" aria-label="Lembretes">
        <Icone nome="lembretes" tamanho={21} />
      </BotaoLink>
      <Botao variante="iconePlano" aria-label="Novo" onClick={() => abrir()}>
        <Icone nome="mais" tamanho={21} />
      </Botao>
    </>
  );
}
