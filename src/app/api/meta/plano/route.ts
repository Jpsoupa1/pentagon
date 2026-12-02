import { rotaMeta } from "@/server/meta/rota";
import { importarPlanoMeta, lerPlanoDoPedido } from "@/server/servicos/meta-plano";

/**
 * POST: importa o plano da Meta (perfil, refeições e treinos). Já existe plano: 409, a menos que
 * o corpo traga `substituir: true`. O plano do dono nunca fica no repositório: vem deste pedido.
 */
export const POST = rotaMeta(
  async ({ req, userId }) => importarPlanoMeta(userId, await lerPlanoDoPedido(req)),
  { status: 201, reconciliar: true },
);
