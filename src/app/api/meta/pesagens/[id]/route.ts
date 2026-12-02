import { idSchema } from "@/server/api";
import { excluirPesagem } from "@/server/servicos/meta-progresso";
import { rotaMeta } from "@/server/meta/rota";

export const DELETE = rotaMeta<{ id: string }>(async ({ userId, params }) => {
  await excluirPesagem(userId, idSchema.parse(params.id));
});
