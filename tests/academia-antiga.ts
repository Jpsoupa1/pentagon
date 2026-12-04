import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { hojeLocal, paraUtc, segundaDe } from "../src/lib/tempo";
import { events } from "../src/server/db/schema";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type QualquerDb = NodePgDatabase<any>;

/**
 * A Academia que o seed da rotina criava antes da Meta (segunda a sexta, 16:00 com 80 min).
 * O seed novo não a cria mais; os testes que dependem dela (agenda, assistente, conflitos) a
 * inserem aqui, no mesmo formato de antes.
 */
export async function semearAcademiaAntiga(db: QualquerDb, userId: string, agora = new Date()) {
  const data = segundaDe(hojeLocal(agora));
  await db.insert(events).values({
    userId,
    titulo: "Academia",
    areaId: "pessoal",
    notas:
      "Horário sugerido: termina às 17:20, quando começa o bloco de Projeto, e sobra tempo para o deslocamento antes da aula das 19:10.",
    inicio: paraUtc(data, "16:00"),
    duracaoMin: 80,
    diasSemana: [1, 2, 3, 4, 5],
    repeteDesde: data,
    lembrarMin: 10,
  });
}
