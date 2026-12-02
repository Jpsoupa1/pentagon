import { dispensarAvisoAcademia } from "@/server/servicos/meta";
import { rotaMeta } from "@/server/meta/rota";

/** DELETE: a pessoa leu o aviso da Academia e ele não volta mais. */
export const DELETE = rotaMeta(async ({ userId }) => {
  await dispensarAvisoAcademia(userId);
});
