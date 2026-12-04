import type { Metadata, Viewport } from "next";
import { viewportDoTema } from "@/lib/viewport";
import { aparenciaDoUsuario } from "@/server/aparencia";
import { ModoVoz } from "@/components/voz/ModoVoz";
import type { ExecucaoVisivel } from "@/lib/assistente";
import { visaoDaExecucao } from "@/server/assistente/visao";
import { NaoEncontrado } from "@/server/erros";
import { exigirUsuario } from "@/server/sessao";
import { obterAjustes } from "@/server/servicos/ajustes";

export const metadata: Metadata = { title: "Assistente" };
// Rota própria no PWA: repete o bloqueio de zoom em vez de depender só da herança do layout raiz.
export async function generateViewport(): Promise<Viewport> {
  return viewportDoTema((await aparenciaDoUsuario()).tema);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Modo voz. Abre direto no "Pronto para ouvir". O atalho do iPhone manda `?texto=` com o que foi
 * ditado; `?execucao=` reabre um resultado (recarregar não refaz o pedido).
 */
export default async function Voz({ searchParams }: PageProps<"/voz">) {
  const usuario = await exigirUsuario();
  const { texto, execucao } = await searchParams;
  const { assistenteMostrarFeito } = await obterAjustes(usuario.id);
  let inicial: ExecucaoVisivel | null = null;
  if (typeof execucao === "string" && UUID.test(execucao)) {
    inicial = await visaoDaExecucao(usuario.id, execucao).catch((e) => {
      if (e instanceof NaoEncontrado) return null;
      throw e;
    });
  }
  return (
    <ModoVoz
      textoInicial={typeof texto === "string" && texto.trim() ? texto.slice(0, 500) : null}
      execucaoInicial={inicial}
      mostrarFeito={assistenteMostrarFeito}
    />
  );
}
