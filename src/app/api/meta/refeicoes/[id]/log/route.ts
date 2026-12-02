import { logRefeicaoSchema } from "@/lib/meta-api";
import { corpo, idSchema } from "@/server/api";
import { marcarRefeicao } from "@/server/servicos/meta";
import { rotaMeta } from "@/server/meta/rota";

/** PUT { data, feito } */
export const PUT = rotaMeta<{ id: string }>(
  async ({ userId, params, req }) =>
    marcarRefeicao(userId, idSchema.parse(params.id), await corpo(req, logRefeicaoSchema)),
  // Marcada, a refeição não toca: reagenda para tirar o envio que estava no QStash.
  { reconciliar: true },
);
