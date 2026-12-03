import { DatabaseError } from "pg";

/**
 * O que é seguro logar de um erro do servidor: `name`, a primeira linha de `message` e o código da
 * causa. O erro do Drizzle repete a consulta e os parâmetros (o id do usuário, valores gravados)
 * depois da primeira linha, e `cause.message` faz o mesmo: nunca vão para o log.
 * Só erro do Postgres (`DatabaseError`) ganha o rótulo SQLSTATE; erro de rede ou do Node (ECONNRESET,
 * EPIPE) ganha "código", para não parecer um código do banco.
 * Devolve só strings, para o `console.error` não imprimir o objeto do erro.
 */
export function resumoDoErroParaLog(erro: unknown): string[] {
  if (!(erro instanceof Error)) return ["Erro", ""];
  const partes = [erro.name, erro.message.split("\n")[0]];
  const alvo = erro instanceof DatabaseError ? erro : erro.cause;
  if (alvo instanceof DatabaseError) {
    if (alvo.code) partes.push(`SQLSTATE ${alvo.code}`);
    return partes;
  }
  const codigo = (alvo as { code?: unknown } | undefined)?.code;
  if (typeof codigo === "string" || typeof codigo === "number") partes.push(`código ${codigo}`);
  return partes;
}
