import { decisaoAjusteSchema } from "@/lib/meta-api";
import { corpo, idSchema } from "@/server/api";
import { decidirAjuste } from "@/server/servicos/meta-progresso";
import { rotaMeta } from "@/server/meta/rota";

/** POST { acao: "aplicar" | "dispensar" } */
export const POST = rotaMeta<{ id: string }>(async ({ userId, params, req }) =>
  decidirAjuste(userId, idSchema.parse(params.id), await corpo(req, decisaoAjusteSchema)),
);
