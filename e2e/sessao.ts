// Cria um usuário e uma sessão direto no banco de teste (nunca em produção).
import { randomBytes } from "node:crypto";
import { Pool } from "pg";

/** Só banco da própria máquina (o CI também usa localhost): qualquer outro host é recusado. */
export function exigirBancoLocal(url: string) {
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error("Recusado: DATABASE_URL inválida.");
  }
  if (!["localhost", "127.0.0.1"].includes(host)) {
    throw new Error("Recusado: o e2e só roda em banco local.");
  }
}

export const EMAIL_TESTE = "teste@pentagon.local";

export async function criarSessaoDeTeste(url: string) {
  exigirBancoLocal(url);
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    const { rows } = await pool.query(
      `insert into users (id, name, email) values ($1, $2, $3)
       on conflict (email) do update set name = excluded.name returning id`,
      [crypto.randomUUID(), "João Pedro Souza", EMAIL_TESTE],
    );
    const userId = rows[0].id as string;
    // Limpa dados de execuções anteriores para cada rodada começar do zero.
    for (const t of [
      "events",
      "subjects",
      "assessments",
      "reminders",
      "settings",
      "sessions",
      "study_tracks",
      "calendar_tokens",
      "push_subscriptions",
      "notifications",
      "holidays",
      "assistant_runs",
      "flashcards",
      "roadmap_requirement_progress",
      "roadmap_practice_progress",
      // O plano da Meta: treinos e refeições levam junto exercícios, sessões, séries e registros.
      "meta_series_log",
      "meta_sessoes",
      "meta_treinos",
      "meta_refeicoes",
      "meta_dia",
      "meta_pesagens",
      "meta_medidas",
      "meta_ajustes",
      "meta_perfil",
    ]) {
      await pool.query(`delete from ${t} where user_id = $1`, [userId]);
    }
    const token = randomBytes(32).toString("hex");
    await pool.query(
      `insert into sessions (session_token, user_id, expires) values ($1, $2, now() + interval '1 day')`,
      [token, userId],
    );
    return { userId, token };
  } finally {
    await pool.end();
  }
}

export const EMAIL_FORA_DO_PLANO = "amigo@pentagon.local";
/** Sessão da conta fora do plano, já com a DevOps, a Segurança e o roadmap semeados (global-setup). */
export const ESTADO_AMIGO = "e2e/.auth/amigo.json";

/** Sessão de um segundo usuário (sem mexer nos dados de ninguém): cookie pronto para o Playwright. */
export async function criarSessaoDeOutroUsuario(url: string, email: string) {
  exigirBancoLocal(url);
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    const { rows } = await pool.query(
      `insert into users (id, name, email) values ($1, $2, $3)
       on conflict (email) do update set name = excluded.name returning id`,
      [crypto.randomUUID(), "Amigo", email],
    );
    const token = randomBytes(32).toString("hex");
    await pool.query(
      `insert into sessions (session_token, user_id, expires) values ($1, $2, now() + interval '1 day')`,
      [token, rows[0].id],
    );
    return {
      cookies: [
        {
          name: "authjs.session-token",
          value: token,
          domain: "localhost",
          path: "/",
          expires: Math.floor(Date.now() / 1000) + 86_400,
          httpOnly: true,
          secure: false,
          sameSite: "Lax" as const,
        },
      ],
      origins: [],
    };
  } finally {
    await pool.end();
  }
}
