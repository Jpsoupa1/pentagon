import { obterProgresso } from "@/server/servicos/meta-progresso";
import { rotaMeta } from "@/server/meta/rota";

export const GET = rotaMeta(async ({ userId }) => obterProgresso(userId));
