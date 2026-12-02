import { Casca } from "@/components/shell/Casca";
import { Doca } from "@/components/shell/Doca";
import { BarraLateral, PilulaFlutuante } from "@/components/shell/Navegacao";
import { AquecerCache } from "@/components/shell/AquecerCache";
import { EditarOcorrenciaProvider } from "@/components/shell/EditarOcorrencia";
import { FilaOffline } from "@/components/shell/FilaOffline";
import { NovoItemProvider } from "@/components/shell/NovoItemProvider";
import s from "@/components/shell/Shell.module.css";
import { FundoVivo } from "@/components/ui/FundoVivo";
import { recebeConteudoPessoal } from "@/server/permissao";
import { temDonosDefinidos } from "@/server/plano/migracao";
import { exigirUsuario } from "@/server/sessao";
import { obterAjustes } from "@/server/servicos/ajustes";
import { listarDisciplinas } from "@/server/servicos/disciplinas";
import { resumoNavegacao } from "@/server/servicos/navegacao";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const usuario = await exigirUsuario();
  const [{ contadores }, disciplinas, ajustes] = await Promise.all([
    resumoNavegacao(usuario.id),
    listarDisciplinas(usuario.id),
    obterAjustes(usuario.id),
  ]);
  const opcoesDisciplina = disciplinas.map(({ id, nome, sigla }) => ({ id, nome, sigla }));
  const dono = recebeConteudoPessoal(usuario.email);
  // Sem OWNER_EMAILS todo mundo "é dono", mas a Meta (dado de saúde) não abre para ninguém.
  const podeMeta = temDonosDefinidos() && dono;
  return (
    <NovoItemProvider disciplinas={opcoesDisciplina}>
      <EditarOcorrenciaProvider disciplinas={opcoesDisciplina} fuso={ajustes.fuso}>
        <Casca>
          <FundoVivo />
          <BarraLateral contadores={contadores} dono={dono} podeMeta={podeMeta} />
          <main className={s.principal} id="conteudo">
            <div className={s.conteudo}>{children}</div>
          </main>
          <Doca contadores={contadores} dono={dono} podeMeta={podeMeta} />
          <PilulaFlutuante contadores={contadores} dono={dono} podeMeta={podeMeta} />
          <FilaOffline />
          <AquecerCache />
        </Casca>
      </EditarOcorrenciaProvider>
    </NovoItemProvider>
  );
}
