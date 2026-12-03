"use client";

import type { ResultadoPentagono } from "@/lib/pentagono-dia";
import { PontoArea } from "../../ui/ChipArea";
import { FolhaInferior } from "../../ui/FolhaInferior";
import { Linha, ListaAgrupada, RodapeSecao } from "../../ui/Lista";

/** A folha "Seu dia": uma linha por área com o que contou e a porcentagem. */
export function FolhaSeuDia({
  aberta,
  aoFechar,
  resultado,
}: {
  aberta: boolean;
  aoFechar: () => void;
  resultado: ResultadoPentagono;
}) {
  return (
    <FolhaInferior aberta={aberta} aoFechar={aoFechar} titulo="Seu dia">
      <ListaAgrupada aria-label="Áreas do dia">
        {resultado.eixos.map((e) => (
          <Linha
            key={e.id}
            icone={<PontoArea area={e.id} />}
            titulo={e.nome}
            subtitulo={e.detalhe}
            fim={e.ativo ? `${Math.round(e.v * 100)}%` : "Inativo"}
          />
        ))}
      </ListaAgrupada>
      <RodapeSecao>
        {resultado.semNada
          ? "Sem nada previsto hoje."
          : `A média das áreas ativas dá ${resultado.porcentagem}%. Área inativa fica fora da conta.`}
      </RodapeSecao>
    </FolhaInferior>
  );
}
