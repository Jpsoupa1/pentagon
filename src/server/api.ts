import "server-only";
import { after, NextResponse, type NextRequest } from "next/server";
import { z, ZodError } from "zod";
import { auth } from "./auth";
import {
  Conflito,
  CorpoGrandeDemais,
  EntradaInvalida,
  LimiteExcedido,
  NaoEncontrado,
  Proibido,
  SemCreditos,
} from "./erros";
import { resumoDoErroParaLog } from "./log-erro";

type Contexto<P> = { userId: string; req: NextRequest; params: P };

/**
 * Envolve um Route Handler: exige sessão, trata erros de validação e de negócio
 * e serializa a resposta em JSON. Toda rota de dados passa por aqui.
 */
export function rota<P = Record<string, never>>(
  fn: (ctx: Contexto<P>) => Promise<unknown>,
  /** reconciliar: depois de responder, reagenda os avisos (a mudança mexeu em horários). */
  opcoes: { status?: number; reconciliar?: boolean } = {},
) {
  return async (req: NextRequest, ctx: { params: Promise<P> }) => {
    const sessao = await auth();
    if (!sessao?.user?.id) {
      return NextResponse.json({ erro: "Faça login para continuar." }, { status: 401 });
    }
    try {
      const userId = sessao.user.id;
      const resultado = await fn({ userId, req, params: await ctx.params });
      if (opcoes.reconciliar) {
        after(async () => {
          const { reconciliarAvisos } = await import("./servicos/avisos");
          await reconciliarAvisos(userId).catch((e) => console.error("Reagendar avisos falhou", e));
        });
      }
      if (resultado instanceof Response) return resultado;
      if (resultado === undefined) return new NextResponse(null, { status: 204 });
      return NextResponse.json(resultado, { status: opcoes.status ?? 200 });
    } catch (erro) {
      return respostaDeErro(erro);
    }
  };
}

type ErroPg = { code: string; constraint?: string; message: string };

function erroDoPostgres(erro: unknown): ErroPg | null {
  for (let e = erro, i = 0; e instanceof Error && i < 3; e = e.cause, i++) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) {
      return { code, constraint: (e as { constraint?: string }).constraint, message: e.message };
    }
  }
  return null;
}

export function respostaDeErro(erro: unknown) {
  if (erro instanceof ZodError) {
    return NextResponse.json(
      { erro: "Dados inválidos.", campos: z.flattenError(erro).fieldErrors },
      { status: 400 },
    );
  }
  if (erro instanceof EntradaInvalida) {
    return NextResponse.json({ erro: erro.message, detalhes: erro.detalhes }, { status: 400 });
  }
  if (erro instanceof CorpoGrandeDemais)
    return NextResponse.json({ erro: erro.message }, { status: 413 });
  if (erro instanceof Proibido) return NextResponse.json({ erro: erro.message }, { status: 403 });
  if (erro instanceof NaoEncontrado)
    return NextResponse.json({ erro: erro.message }, { status: 404 });
  if (erro instanceof Conflito) {
    return NextResponse.json(
      { erro: erro.message, motivo: erro.motivo, detalhes: erro.detalhes },
      { status: 409 },
    );
  }
  if (erro instanceof LimiteExcedido)
    return NextResponse.json({ erro: erro.message, codigo: "limite" }, { status: 429 });
  if (erro instanceof SemCreditos)
    return NextResponse.json({ erro: erro.message, codigo: "sem_creditos" }, { status: 503 });
  if (erro instanceof SyntaxError)
    return NextResponse.json({ erro: "JSON inválido." }, { status: 400 });
  // O Drizzle embrulha o erro do pg em `cause`. O `detail` do pg traz a linha inteira (dado pessoal):
  // não vai para o log nem para a resposta.
  const pg = erroDoPostgres(erro);
  if (pg?.code === "23514")
    return NextResponse.json({ erro: "Valor não aceito." }, { status: 400 });
  console.error(
    "API falhou",
    ...resumoDoErroParaLog(erro),
    ...(pg?.constraint ? [`constraint ${pg.constraint}`] : []),
  );
  return NextResponse.json({ erro: "Erro interno. Tente de novo." }, { status: 500 });
}

export async function corpo<T extends z.ZodType>(
  req: NextRequest,
  schema: T,
): Promise<z.output<T>> {
  return schema.parse(await req.json());
}

export const idSchema = z.uuid({ message: "Identificador inválido" });
