import "server-only";
import { cache } from "react";
import { APARENCIA_PADRAO, aparenciaDe, type Aparencia } from "@/lib/aparencia";
import { auth } from "./auth";
import { obterAjustes } from "./servicos/ajustes";

/**
 * Aparência de quem está logado, para o <html> do layout raiz.
 * Sem sessão (login, offline) ou com qualquer falha, devolve o padrão: o tema nunca derruba a página.
 * Os campos novos de `settings` podem não existir ainda; `aparenciaDe` trata a ausência.
 */
export const aparenciaDoUsuario = cache(async (): Promise<Aparencia> => {
  try {
    const sessao = await auth();
    if (!sessao?.user?.id) return APARENCIA_PADRAO;
    return aparenciaDe(await obterAjustes(sessao.user.id));
  } catch {
    return APARENCIA_PADRAO;
  }
});
