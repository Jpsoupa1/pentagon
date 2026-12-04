import { consultaDiaSchema } from "@/lib/meta-api";
import { obterHoje } from "@/server/servicos/meta";
import { rotaMeta } from "@/server/meta/rota";

/** GET ?data=AAAA-MM-DD (sem data, é hoje em São Paulo). */
export const GET = rotaMeta(async ({ userId, req }) => {
  const { data } = consultaDiaSchema.parse({
    data: req.nextUrl.searchParams.get("data") ?? undefined,
  });
  return obterHoje(userId, data);
});
