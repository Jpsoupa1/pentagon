import { DatabaseError } from "pg";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth", () => ({ auth: vi.fn() }));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: () => {} }));

const { resumoDoErroParaLog } = await import("./log-erro");
const { respostaDeErro } = await import("./api");

function erroDoDrizzle(causa: unknown) {
  return new Error(
    'Failed query: insert into "settings" ("user_id", "peso") values ($1, $2)\nparams: uid-123,texto-pessoal',
    { cause: causa },
  );
}

function erroDoBanco(code: string) {
  const e = new DatabaseError('invalid input syntax for type uuid: "uid-123"', 0, "error");
  e.code = code;
  return e;
}

describe("resumoDoErroParaLog", () => {
  it("erro do Postgres embrulhado leva SQLSTATE e nenhum parâmetro", () => {
    const partes = resumoDoErroParaLog(erroDoDrizzle(erroDoBanco("22P02")));
    expect(partes).toContain("SQLSTATE 22P02");
    expect(partes.join(" ")).not.toMatch(/uid-123|texto-pessoal/);
  });

  it("erro do Postgres cru leva SQLSTATE", () => {
    expect(resumoDoErroParaLog(erroDoBanco("23505"))).toContain("SQLSTATE 23505");
  });

  it("erro de rede não é rotulado como SQLSTATE", () => {
    const causa = Object.assign(new Error("connect ECONNREFUSED uid-123"), {
      code: "ECONNREFUSED",
    });
    const partes = resumoDoErroParaLog(erroDoDrizzle(causa));
    expect(partes.join(" ")).not.toContain("SQLSTATE");
    expect(partes).toContain("código ECONNREFUSED");
    expect(partes.join(" ")).not.toMatch(/uid-123|texto-pessoal/);
  });

  it("valor que não é Error vira um resumo neutro", () => {
    expect(resumoDoErroParaLog("falhou")).toEqual(["Erro", ""]);
  });
});

describe("respostaDeErro", () => {
  it("erro de rede no meio de uma gravação dá 500 e loga só strings, sem parâmetros", async () => {
    const espiao = vi.spyOn(console, "error").mockImplementation(() => {});
    const causa = Object.assign(new Error("read ECONNRESET"), { code: "ECONNRESET" });
    const resposta = respostaDeErro(erroDoDrizzle(causa));
    expect(resposta.status).toBe(500);
    const argumentos = espiao.mock.calls.flat();
    expect(argumentos.every((a) => typeof a === "string")).toBe(true);
    expect(argumentos.join(" ")).not.toMatch(/uid-123|texto-pessoal/);
    espiao.mockRestore();
  });

  it("violação de check continua dando 400 sem log", async () => {
    const espiao = vi.spyOn(console, "error").mockImplementation(() => {});
    const resposta = respostaDeErro(erroDoDrizzle(erroDoBanco("23514")));
    expect(resposta.status).toBe(400);
    expect(espiao).not.toHaveBeenCalled();
    espiao.mockRestore();
  });
});
