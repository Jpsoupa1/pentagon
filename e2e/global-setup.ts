import { mkdirSync, writeFileSync } from "node:fs";
import "../scripts/env";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { semearTrilha } from "../src/server/estudos/seed";
import { semearRoadmap } from "../src/server/roadmap/seed";
import { semearSeguranca } from "../src/server/estudos/seguranca";
import { semearRotina } from "../src/server/rotina/seed";
import { semearAcademiaAntiga } from "../tests/academia-antiga";
import { PLANO_EXEMPLO } from "../tests/plano-exemplo";
import { iniciarClaudeFalso } from "./claude-falso";
import {
  criarSessaoDeOutroUsuario,
  criarSessaoDeTeste,
  EMAIL_FORA_DO_PLANO,
  ESTADO_AMIGO,
} from "./sessao";

// Os testes olham semanas fixas (19/10 a 9/11/2026). A rotina e a Segurança começam na semana
// de `agora`, então o seed usa a data em que esses testes foram escritos, e não a data real.
const SEMEADO_EM = new Date("2026-10-19T12:00:00-03:00");

/**
 * O dono importa o plano da Meta pela API, como pela tela. É o plano de exemplo, inventado: o plano
 * de verdade nunca fica no repositório. O servidor já está de pé quando o globalSetup roda.
 */
async function importarPlanoDeExemplo(porta: number, token: string) {
  const origem = `http://localhost:${porta}`;
  const r = await fetch(`${origem}/api/meta/plano`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `authjs.session-token=${token}`,
      origin: origem,
    },
    body: JSON.stringify(PLANO_EXEMPLO),
  });
  if (r.status !== 201) {
    throw new Error(`Importar o plano de exemplo falhou (${r.status}): ${await r.text()}`);
  }
}

export default async function globalSetup() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definida para os testes e2e.");
  const porta = Number(process.env.PORTA_E2E ?? 3100);
  const claude = await iniciarClaudeFalso(porta + 99);
  const { token, userId } = await criarSessaoDeTeste(url);
  const pool = new Pool({ connectionString: url, max: 1 });
  let estadoAmigo: Awaited<ReturnType<typeof criarSessaoDeOutroUsuario>>;
  try {
    await semearTrilha(drizzle(pool), userId);
    await semearRotina(drizzle(pool), userId, SEMEADO_EM);
    await semearAcademiaAntiga(drizzle(pool), userId, SEMEADO_EM);
    await semearSeguranca(drizzle(pool), userId, SEMEADO_EM);
    await semearRoadmap(drizzle(pool), [userId]);
    // De propósito, sem `migrarPlano`: o dono migrado é coberto em
    // tests/integracao/arquivamento.test.ts, e os e2e de Agenda ainda leem a DevOps do dono.

    // Estudos, Trilhas e Roadmap não abrem mais para o dono (vão para /plano). Esses e2e rodam
    // com a conta fora do OWNER_EMAILS, que recebe o mesmo seed e mantém as telas antigas.
    estadoAmigo = await criarSessaoDeOutroUsuario(url, EMAIL_FORA_DO_PLANO);
    const { rows } = await pool.query("select id from users where email = $1", [
      EMAIL_FORA_DO_PLANO,
    ]);
    const amigo = rows[0].id as string;
    await semearTrilha(drizzle(pool), amigo);
    await semearRotina(drizzle(pool), amigo, SEMEADO_EM);
    await semearAcademiaAntiga(drizzle(pool), amigo, SEMEADO_EM);
    await semearSeguranca(drizzle(pool), amigo, SEMEADO_EM);
    await semearRoadmap(drizzle(pool), [amigo]);
  } finally {
    await pool.end();
  }
  await importarPlanoDeExemplo(porta, token);
  mkdirSync("e2e/.auth", { recursive: true });
  writeFileSync(
    "e2e/.auth/estado.json",
    JSON.stringify({
      cookies: [
        {
          name: "authjs.session-token",
          value: token,
          domain: "localhost",
          path: "/",
          expires: Math.floor(Date.now() / 1000) + 86_400,
          httpOnly: true,
          secure: false,
          sameSite: "Lax",
        },
      ],
      origins: [],
    }),
  );
  writeFileSync(ESTADO_AMIGO, JSON.stringify(estadoAmigo));
  return () => new Promise<void>((ok) => claude.close(() => ok()));
}
