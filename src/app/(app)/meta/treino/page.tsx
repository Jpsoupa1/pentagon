import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TreinoTela } from "@/components/telas/meta/TreinoTela";
import { letrasTreino } from "@/lib/dominio";
import { diaCivil } from "@/lib/meta/tempo";
import { treinoDoDia, treinoEmFoco } from "@/lib/meta/treinos";
import { NaoEncontrado } from "@/server/erros";
import { exigirUsuario } from "@/server/sessao";
import { exigirMeta, listarTreinos } from "@/server/servicos/meta";
import { obterFicha } from "@/server/servicos/meta-treino";

export const metadata: Metadata = { title: "Treino" };

/** Ficha do treino pedido (ou o de hoje, ou o próximo) e a letra do treino de hoje. */
async function carregar(userId: string, pedido: string | string[] | undefined) {
  const agora = new Date();
  await exigirMeta(userId);
  const treinos = (await listarTreinos(userId)).map((t) => ({
    letra: t.letra,
    diaSemana: t.dia_semana,
  }));
  const hoje = diaCivil(agora);
  const letraPedida = typeof pedido === "string" ? pedido.toUpperCase() : "";
  const letra =
    letrasTreino.find((l) => l === letraPedida && treinos.some((t) => t.letra === l)) ??
    letrasTreino.find(
      (l) => l === (treinoEmFoco(treinos, hoje)?.treino.letra ?? treinos[0]?.letra),
    );
  if (!letra) throw new NaoEncontrado("Treino");
  return {
    ficha: await obterFicha(userId, letra, agora),
    letraDoDia: treinoDoDia(treinos, hoje)?.letra ?? null,
  };
}

/**
 * Meta, aba Treino. A Meta é conteúdo pessoal: quem não pode usá-la recebe 404, como se a página
 * não existisse. Sem `?treino=`, abre o treino de hoje ou, no descanso, o próximo.
 */
export default async function PaginaTreino({ searchParams }: PageProps<"/meta/treino">) {
  const usuario = await exigirUsuario();
  const { treino } = await searchParams;
  const dados = await carregar(usuario.id, treino).catch((erro) => {
    if (erro instanceof NaoEncontrado) notFound();
    throw erro;
  });
  return (
    <TreinoTela key={dados.ficha.treino.id} ficha={dados.ficha} letraDoDia={dados.letraDoDia} />
  );
}
