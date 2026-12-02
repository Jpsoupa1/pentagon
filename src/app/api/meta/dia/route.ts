import { diaSchema } from "@/lib/meta-api";
import { corpo } from "@/server/api";
import { atualizarDia } from "@/server/servicos/meta";
import { rotaMeta } from "@/server/meta/rota";

/** PUT { data, agua_ml? | agua_delta? | desfazer_agua?, creatina?, whey?, peso_opcional_kg? } */
export const PUT = rotaMeta(
  async ({ userId, req }) => atualizarDia(userId, await corpo(req, diaSchema)),
  { reconciliar: true },
);
