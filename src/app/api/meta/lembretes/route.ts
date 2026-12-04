import { lembreteMetaSchema } from "@/lib/meta-api";
import { corpo } from "@/server/api";
import { rotaMeta } from "@/server/meta/rota";
import { atualizarLembreteDaMeta, listarLembretesDaMeta } from "@/server/servicos/meta-lembretes";

export const GET = rotaMeta(async ({ userId }) => ({
  lembretes: await listarLembretesDaMeta(userId),
}));

/** PATCH { alvo: "pesagem" | "creatina", ativo?, horario? } ou { alvo: "refeicao", id, ... } ou { alvo: "treino", letra, ativo } */
export const PATCH = rotaMeta(
  async ({ userId, req }) => ({
    lembretes: await atualizarLembreteDaMeta(userId, await corpo(req, lembreteMetaSchema)),
  }),
  { reconciliar: true },
);
