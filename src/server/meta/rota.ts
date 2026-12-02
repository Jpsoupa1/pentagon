import "server-only";
import { rota } from "../api";
import { exigirMeta } from "../servicos/meta";

/**
 * `rota()` para a Meta: confere a permissão antes de ler o corpo,
 * o query e os parâmetros. Assim quem não recebe a Meta responde 404 mesmo com pedido inválido,
 * e as mensagens de validação não revelam que a Meta existe.
 */
export function rotaMeta<P = Record<string, never>>(
  fn: Parameters<typeof rota<P>>[0],
  opcoes?: Parameters<typeof rota<P>>[1],
) {
  return rota<P>(async (ctx) => {
    await exigirMeta(ctx.userId);
    return fn(ctx);
  }, opcoes);
}
