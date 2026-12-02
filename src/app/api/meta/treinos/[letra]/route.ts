import { z } from "zod";
import { letrasTreino } from "@/lib/dominio";
import { obterFicha } from "@/server/servicos/meta-treino";
import { rotaMeta } from "@/server/meta/rota";

const letraSchema = z.string().toUpperCase().pipe(z.enum(letrasTreino));

/** Ficha do treino: exercícios, sessão aberta de hoje e a última sessão concluída de cada exercício. */
export const GET = rotaMeta<{ letra: string }>(async ({ userId, params }) =>
  obterFicha(userId, letraSchema.parse(params.letra)),
);
