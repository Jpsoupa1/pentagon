import { serieSchema } from "@/lib/meta-api";
import { corpo } from "@/server/api";
import { gravarSerie } from "@/server/servicos/meta-treino";
import { rotaMeta } from "@/server/meta/rota";

/** PUT { sessao_id, exercicio_id, numero, carga_kg, reps, concluida, variante?, chave_idem } (entra na fila offline). */
export const PUT = rotaMeta(async ({ userId, req }) =>
  gravarSerie(userId, await corpo(req, serieSchema)),
);
