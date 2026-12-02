import type { MedidaApi } from "../meta-api";

export const PARTES_DO_CORPO = [
  { chave: "braco_cm", rotulo: "Braço" },
  { chave: "peito_cm", rotulo: "Peito" },
  { chave: "cintura_cm", rotulo: "Cintura" },
  { chave: "coxa_cm", rotulo: "Coxa" },
] as const;

export type ChaveMedida = (typeof PARTES_DO_CORPO)[number]["chave"];

export type ResumoDaMedida = {
  chave: ChaveMedida;
  rotulo: string;
  /** Última medida registrada dessa parte, ou null se nunca mediu. */
  atual: number | null;
  /** Diferença para a medida anterior da mesma parte, em cm com uma casa; null sem medida anterior. */
  diferenca: number | null;
};

/**
 * Última medida de cada parte e a diferença para a anterior. Cada parte olha as suas próprias
 * medições, porque um dia pode ter só o braço medido. Recebe da mais antiga para a mais nova.
 */
export function resumoDasMedidas(medidas: readonly MedidaApi[]): ResumoDaMedida[] {
  return PARTES_DO_CORPO.map(({ chave, rotulo }) => {
    const valores = [...medidas]
      .sort((a, b) => a.data.localeCompare(b.data))
      .map((m) => m[chave])
      .filter((v): v is number => v !== null);
    const atual = valores.at(-1) ?? null;
    const antes = valores.at(-2);
    return {
      chave,
      rotulo,
      atual,
      diferenca:
        atual !== null && antes !== undefined ? Math.round((atual - antes) * 10) / 10 : null,
    };
  });
}

/** `+1,5 cm`, `-0,5 cm` (com o sinal de menos) ou `igual`. */
export function textoDaDiferenca(cm: number): string {
  if (cm === 0) return "igual";
  const [inteiro, decimal] = Math.abs(cm).toFixed(1).split(".");
  const numero = decimal === "0" ? inteiro : `${inteiro},${decimal}`;
  return `${cm > 0 ? "+" : "−"}${numero} cm`;
}
