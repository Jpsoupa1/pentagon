import { obterDieta } from "@/server/servicos/meta";
import { rotaMeta } from "@/server/meta/rota";

export const GET = rotaMeta(async ({ userId }) => obterDieta(userId));
