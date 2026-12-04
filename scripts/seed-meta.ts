// npm run seed:meta -- caminho.json [email]  → importa o plano da Meta de um arquivo JSON (o formato
// da tela "Importar plano") para quem ainda não tem plano. Só contra banco local.
// O plano do dono nunca fica no repositório: o arquivo vem de fora dele.
import "./env";
import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { ehBancoLocal, urlDoBanco } from "../src/server/db/url";
import { users } from "../src/server/db/schema";
import { Conflito } from "../src/server/erros";
import { importarPlano } from "../src/server/meta/importar";
import { validarPlano, type PlanoImportado } from "../src/server/meta/plano-schema";
import { recebeConteudoPessoal } from "../src/server/permissao";
import { temDonosDefinidos } from "../src/server/plano/migracao";

export async function importarPlanoParaDonos(
  db: ReturnType<typeof drizzle>,
  plano: PlanoImportado,
  email?: string,
) {
  const alvo = email
    ? await db
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.email, email))
    : await db.select({ id: users.id, email: users.email }).from(users);
  // A Meta é conteúdo pessoal: só o dono (OWNER_EMAILS) recebe; sem OWNER_EMAILS, ninguém.
  if (!temDonosDefinidos()) {
    console.log("OWNER_EMAILS não definida: importação da Meta ignorada.");
    return;
  }
  for (const u of alvo.filter((x) => recebeConteudoPessoal(x.email))) {
    try {
      await importarPlano(db, u.id, plano);
      console.log(`Meta de ${u.email}: plano importado.`);
    } catch (e) {
      if (!(e instanceof Conflito)) throw e;
      console.log(`Meta de ${u.email}: já tinha plano, nada mudou.`);
    }
  }
}

/** Lê o arquivo e valida o formato. Nunca imprime o conteúdo: só onde está o erro. */
export function lerPlanoDoArquivo(caminho: string): PlanoImportado {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(caminho, "utf8"));
  } catch {
    throw new Error(`Não consegui ler um JSON em ${caminho}.`);
  }
  const lido = validarPlano(json);
  if (!lido.ok) {
    throw new Error(
      `O plano tem erros:\n${lido.problemas.map((p) => `  ${p.campo}: ${p.motivo}`).join("\n")}`,
    );
  }
  return lido.plano;
}

if (process.argv[1]?.endsWith("seed-meta.ts")) {
  const [caminho, email] = process.argv.slice(2);
  const url = process.env.DATABASE_URL ?? "";
  if (!caminho) {
    console.error("Uso: npm run seed:meta -- caminho.json [email]");
    process.exit(1);
  }
  // Em produção o plano entra pela tela "Importar plano". Este script é para o banco local.
  if (!ehBancoLocal(url)) {
    console.error("Recusado: seed:meta só roda contra o banco local (localhost).");
    process.exit(1);
  }
  if (!temDonosDefinidos()) {
    console.error("Recusado: defina OWNER_EMAILS. Sem dono, a Meta não abre para ninguém.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: urlDoBanco(url), max: 1 });
  Promise.resolve()
    .then(() => importarPlanoParaDonos(drizzle(pool), lerPlanoDoArquivo(caminho), email))
    .catch((e) => {
      console.error(e instanceof Error ? e.message : e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
