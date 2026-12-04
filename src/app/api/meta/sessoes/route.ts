import { abrirSessaoSchema } from "@/lib/meta-api";
import { corpo } from "@/server/api";
import { abrirSessao } from "@/server/servicos/meta-treino";
import { rotaMeta } from "@/server/meta/rota";

/** POST { treino_id, data? }: abre a sessão do dia ou devolve a que já estava aberta. */
export const POST = rotaMeta(async ({ userId, req }) =>
  abrirSessao(userId, await corpo(req, abrirSessaoSchema)),
);
