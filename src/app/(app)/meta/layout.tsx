import { MetaSemPlano } from "@/components/telas/meta/MetaSemPlano";
import s from "@/components/telas/meta/Meta.module.css";
import { exigirMetaNaPagina } from "@/server/meta/pagina";
import { exigirUsuario } from "@/server/sessao";
import { temPlanoMeta } from "@/server/servicos/meta";

/**
 * Casca de toda a Meta: confere a permissão no servidor (quem não é dono vê o 404) e fixa a cor
 * da área (verde da Meta); o destaque segue o dos Ajustes. Cada página repete a conferência, porque o layout não roda de
 * novo quando se troca de aba. O cabeçalho e as abas vêm de `CabecalhoDaMeta`, montado pela página.
 * Sem plano importado nenhuma aba tem o que mostrar: o layout troca as abas pelo estado de importar.
 */
export default async function LayoutDaMeta({ children }: LayoutProps<"/meta">) {
  const usuario = await exigirUsuario();
  await exigirMetaNaPagina(usuario.id, { semPlano: true });
  const temPlano = await temPlanoMeta(usuario.id);
  return (
    <div className={s.meta} data-area="meta">
      {temPlano ? children : <MetaSemPlano />}
    </div>
  );
}
