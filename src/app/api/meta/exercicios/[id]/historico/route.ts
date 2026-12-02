import { idSchema } from "@/server/api";
import { historicoDoExercicio } from "@/server/servicos/meta-treino";
import { rotaMeta } from "@/server/meta/rota";

export const GET = rotaMeta<{ id: string }>(async ({ userId, params }) =>
  historicoDoExercicio(userId, idSchema.parse(params.id)),
);
