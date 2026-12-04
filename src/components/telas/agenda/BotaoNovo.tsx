"use client";

import { Icone } from "../../shell/icones";
import { useNovoItem } from "../../shell/NovoItemProvider";
import { Botao } from "../../ui/Botao";

/** O botão Novo do grupo de vidro do topo da Agenda: abre o diálogo "Novo item". */
export function BotaoNovo() {
  const { abrir } = useNovoItem();
  return (
    <Botao variante="iconePlano" aria-label="Novo" onClick={() => abrir()}>
      <Icone nome="mais" tamanho={21} />
    </Botao>
  );
}
