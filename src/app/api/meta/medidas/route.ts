import { medidasSchema } from "@/lib/meta-api";
import { corpo } from "@/server/api";
import { registrarMedidas } from "@/server/servicos/meta-progresso";
import { rotaMeta } from "@/server/meta/rota";

/** POST { data, braco_cm?, peito_cm?, cintura_cm?, coxa_cm? }: uma linha por dia. */
export const POST = rotaMeta(
  async ({ userId, req }) => registrarMedidas(userId, await corpo(req, medidasSchema)),
  { status: 201 },
);
