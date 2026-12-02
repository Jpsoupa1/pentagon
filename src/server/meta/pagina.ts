import "server-only";
import { notFound } from "next/navigation";
import { NaoEncontrado } from "../erros";
import { exigirMeta, temPlanoMeta } from "../servicos/meta";

/**
 * Guarda das páginas `/meta*`: quem não recebe a Meta vê a mesma página 404 de uma rota que não
 * existe. Vale para o layout e para cada página, porque o layout não roda de novo ao trocar de aba.
 * Sem plano importado as páginas também dão 404 (não há o que mostrar); só o layout, que troca as
 * abas pelo estado de importar, passa `{ semPlano: true }` para seguir adiante.
 */
export async function exigirMetaNaPagina(userId: string, opcoes?: { semPlano?: boolean }) {
  try {
    await exigirMeta(userId);
  } catch (erro) {
    if (erro instanceof NaoEncontrado) notFound();
    throw erro;
  }
  if (!opcoes?.semPlano && !(await temPlanoMeta(userId))) notFound();
}
