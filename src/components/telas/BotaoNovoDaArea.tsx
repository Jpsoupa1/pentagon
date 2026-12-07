"use client";

import type { AreaId } from "@/lib/dominio";
import { Icone } from "../shell/icones";
import { useNovoItem } from "../shell/NovoItemProvider";
import { Botao } from "../ui/Botao";

/** O botão Novo do grupo de vidro das telas de uma área: abre o "Novo item" já nessa área. */
export function BotaoNovoDaArea({ area }: { area: AreaId }) {
  const { abrir } = useNovoItem();
  return (
    <Botao variante="iconePlano" aria-label="Novo" onClick={() => abrir({ area })}>
      <Icone nome="mais" tamanho={21} />
    </Botao>
  );
}
