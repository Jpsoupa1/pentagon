import { ControleSegmentadoLinks } from "@/components/ui/ControleSegmentadoLinks";
import type { TreinoApi } from "@/lib/meta-api";
import { DIAS_CURTOS } from "@/lib/tempo";
import s from "./Treino.module.css";

/**
 * Chips A, B, C e D: controle segmentado secundário (cápsula --fill, sem vidro). Cada opção é um
 * link, então a escolha vale ao recarregar. O treino aberto leva `aria-current="page"`.
 */
export function TreinoChips({ treinos, atual }: { treinos: TreinoApi[]; atual: string }) {
  return (
    <div className={s.chips}>
      <ControleSegmentadoLinks
        variante="secundario"
        rotulo="Treinos da semana"
        atual={`/meta/treino?treino=${atual}`}
        opcoes={treinos.map((t) => ({
          href: `/meta/treino?treino=${t.letra}`,
          rotulo: `${t.letra} · ${DIAS_CURTOS[t.dia_semana]}`,
        }))}
      />
    </div>
  );
}
