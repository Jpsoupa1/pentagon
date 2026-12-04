import { pesagemSchema } from "@/lib/meta-api";
import { corpo } from "@/server/api";
import { criarPesagem } from "@/server/servicos/meta-progresso";
import { rotaMeta } from "@/server/meta/rota";

/** POST { data, peso_kg, oficial, substituir? }: 409 se já há oficial na semana e `substituir` não veio. */
export const POST = rotaMeta(
  async ({ userId, req }) => criarPesagem(userId, await corpo(req, pesagemSchema)),
  { status: 201 },
);
