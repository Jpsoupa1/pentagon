import { idSchema } from "@/server/api";
import { concluirSessao } from "@/server/servicos/meta-treino";
import { rotaMeta } from "@/server/meta/rota";

/** Conclui a sessão e devolve o resumo (séries, volume, recordes). */
export const POST = rotaMeta<{ id: string }>(async ({ userId, params }) =>
  concluirSessao(userId, idSchema.parse(params.id)),
);
