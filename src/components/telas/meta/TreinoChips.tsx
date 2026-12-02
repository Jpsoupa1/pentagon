import Link from "next/link";
import { classesVidro } from "@/components/ui/Vidro";
import type { TreinoApi } from "@/lib/meta-api";
import { DIAS_CURTOS } from "@/lib/tempo";
import s from "./Treino.module.css";

/** Chips A, B, C e D. O treino aberto leva `aria-current`; cada chip é um link, então a escolha vale ao recarregar. */
export function TreinoChips({
  treinos,
  atual,
  doDia,
}: {
  treinos: TreinoApi[];
  atual: string;
  /** Letra do treino de hoje, se hoje tem treino. */
  doDia: string | null;
}) {
  return (
    <nav className={s.chips} aria-label="Treinos da semana">
      {treinos.map((t) => (
        <Link
          key={t.letra}
          href={`/meta/treino?treino=${t.letra}`}
          scroll={false}
          className={classesVidro("fino", { toque: true, extra: s.chip })}
          aria-current={t.letra === atual ? "page" : undefined}
        >
          {t.letra} · {DIAS_CURTOS[t.dia_semana]}
          {t.letra === doDia && <span className="sr-only">, treino de hoje</span>}
        </Link>
      ))}
    </nav>
  );
}
