import "server-only";
import type { NextRequest } from "next/server";
import { db } from "../db";
import { CorpoGrandeDemais, EntradaInvalida } from "../erros";
import { importarPlano } from "../meta/importar";
import { LIMITES_DO_PLANO, validarPlano, type ImportacaoDePlano } from "../meta/plano-schema";

const GRANDE_DEMAIS = "O plano é grande demais para importar.";

/**
 * Lê o corpo pelo stream e para ao passar do teto: um pedido sem `content-length` (chunked) ou com
 * ele mentindo não enche a memória antes de a checagem de tamanho rodar.
 */
async function lerCorpoComTeto(req: NextRequest, teto: number): Promise<string> {
  if (Number(req.headers.get("content-length") ?? 0) > teto)
    throw new CorpoGrandeDemais(GRANDE_DEMAIS);
  if (!req.body) return "";
  const leitor = req.body.getReader();
  const pedacos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > teto) {
      await leitor.cancel();
      throw new CorpoGrandeDemais(GRANDE_DEMAIS);
    }
    pedacos.push(value);
  }
  return Buffer.concat(pedacos).toString("utf8");
}

/**
 * Lê e valida o corpo da importação. Os problemas voltam em `detalhes` como `{ campo, motivo }`,
 * para a tela mostrar onde corrigir. O conteúdo recebido nunca vai para a mensagem de erro.
 */
export async function lerPlanoDoPedido(req: NextRequest): Promise<ImportacaoDePlano> {
  const texto = await lerCorpoComTeto(req, LIMITES_DO_PLANO.tamanhoDoArquivo);
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    throw new EntradaInvalida("O arquivo não é um JSON válido.");
  }
  const lido = validarPlano(json);
  if (!lido.ok) {
    throw new EntradaInvalida("O plano tem erros. Corrija e envie de novo.", lido.problemas);
  }
  return lido.plano;
}

/** Grava o plano do usuário (ver `importarPlano` para o que `substituir` preserva). */
export async function importarPlanoMeta(
  userId: string,
  { substituir, ...plano }: ImportacaoDePlano,
  agora = new Date(),
) {
  const r = await importarPlano(db(), userId, plano, { substituir, agora });
  return { substituiu: r.substituiu };
}
