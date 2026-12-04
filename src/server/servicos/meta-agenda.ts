import "server-only";
import { eq } from "drizzle-orm";
import { addDias, diaDaSemana, paraUtc } from "@/lib/tempo";
import type { Intervalo, Ocorrencia } from "../agenda/recorrencia";
import { db } from "../db";
import { metaTreinos, users } from "../db/schema";
import { temDonosDefinidos } from "../plano/migracao";
import { recebeConteudoPessoal } from "../permissao";

/**
 * Bloco do treino na Agenda. Tem o formato de `Ocorrencia`, mas a origem fica fora de
 * `OrigemOcorrencia` de propósito: só a Agenda o recebe (a Home e o assistente seguem como estavam).
 */
export type OcorrenciaDeTreino = Omit<Ocorrencia, "origem"> & { origem: "treino" };

/**
 * Treino do dia como bloco da área Meta na Agenda, derivado de `meta_treinos`.
 * Só para quem usa a Meta (mesma regra de `exigirMeta`, mas sem semear: ler a Agenda não escreve).
 * Refeições não entram na Agenda.
 */
export async function ocorrenciasDeTreino(
  userId: string,
  intervalo: Intervalo,
  fuso: string,
): Promise<OcorrenciaDeTreino[]> {
  if (!temDonosDefinidos()) return [];
  const [u] = await db().select({ email: users.email }).from(users).where(eq(users.id, userId));
  if (!u || !recebeConteudoPessoal(u.email)) return [];

  const treinos = await db().select().from(metaTreinos).where(eq(metaTreinos.userId, userId));
  const saida: OcorrenciaDeTreino[] = [];
  for (let data = intervalo.de; data <= intervalo.ate; data = addDias(data, 1)) {
    const treino = treinos.find((t) => t.diaSemana === diaDaSemana(data));
    if (!treino) continue;
    saida.push({
      chave: `treino:${data}`,
      origem: "treino",
      eventId: treino.id,
      dataOriginal: data,
      titulo: `Treino ${treino.letra} · ${treino.nome}`,
      areaId: "meta",
      subjectId: null,
      local: null,
      inicio: paraUtc(data, treino.horarioInicio.slice(0, 5), fuso),
      fim: paraUtc(data, treino.horarioFim.slice(0, 5), fuso),
      diaInteiro: false,
      movida: false,
      recorrente: true,
    });
  }
  return saida;
}
