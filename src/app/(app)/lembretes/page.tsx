import type { Metadata } from "next";
import { NovoLembrete } from "@/components/telas/Acoes";
import { LinhasLembretes, type LembreteCliente } from "@/components/telas/LinhasLembretes";
import { LinhasLembretesMeta } from "@/components/telas/LembretesMeta";
import { CabecalhoSecao, ListaAgrupada, RodapeSecao } from "@/components/ui/Lista";
import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { CabecalhoPagina, layout } from "@/components/ui/Pagina";
import { PERIODOS, periodoDoHorario, periodoDoInstante } from "@/lib/lembretes-periodo";
import { pluralizar } from "@/lib/plural";
import { dataCurta, hojeLocal, horaLocal, partesLocais } from "@/lib/tempo";
import { exigirUsuario } from "@/server/sessao";
import { obterAjustes } from "@/server/servicos/ajustes";
import { listarLembretes } from "@/server/servicos/lembretes";
import { listarLembretesDaMeta, usaMeta } from "@/server/servicos/meta-lembretes";

export const metadata: Metadata = { title: "Lembretes" };

const REPETE: Record<string, string> = {
  nunca: "",
  diario: "todo dia",
  semanal: "toda semana",
  mensal: "todo mês",
};

export default async function Lembretes() {
  const usuario = await exigirUsuario();
  const { fuso } = await obterAjustes(usuario.id);
  const todos = await listarLembretes(usuario.id);
  const meta = (await usaMeta(usuario.id)) ? await listarLembretesDaMeta(usuario.id) : [];
  const hoje = hojeLocal(new Date(), fuso);
  const formatar = (l: (typeof todos)[number]): LembreteCliente & { minutos: number } => {
    const { data, minutos } = partesLocais(l.quando, fuso);
    return {
      id: l.id,
      texto: l.texto,
      horario: horaLocal(l.quando, fuso),
      minutos,
      dia: data === hoje ? "hoje" : dataCurta(data),
      repete: REPETE[l.repetir],
      concluido: l.concluido,
      atrasado: !l.concluido && data < hoje,
    };
  };
  const abertos = todos.filter((l) => !l.concluido);
  const feitos = todos.filter((l) => l.concluido).map(formatar);
  // Dentro do período, do mais cedo ao mais tarde (o empate fica na ordem do serviço).
  const grupos = PERIODOS.map((p) => ({
    ...p,
    abertos: abertos
      .filter((l) => periodoDoInstante(l.quando, fuso) === p.id)
      .map(formatar)
      .sort((a, b) => a.minutos - b.minutos),
    meta: meta.filter((l) => periodoDoHorario(l.horario) === p.id),
  })).filter((g) => g.abertos.length || g.meta.length);
  // Muda quando o servidor devolve outra lista da Meta: recria as linhas, que guardam estado.
  const versaoMeta = JSON.stringify(meta);

  return (
    <>
      <CabecalhoPagina
        titulo="Lembretes"
        sobre={pluralizar(abertos.length, "aberto", "abertos")}
        botoes={<NovoLembrete />}
      />
      <div className={layout.pilha}>
        {grupos.length ? (
          grupos.map((g) => (
            <section key={g.id} aria-label={g.titulo}>
              <CabecalhoSecao titulo={g.titulo} />
              <ListaAgrupada>
                <LinhasLembretes lembretes={g.abertos} apagavel />
                <LinhasLembretesMeta key={versaoMeta} inicial={meta} periodo={g.id} />
              </ListaAgrupada>
            </section>
          ))
        ) : (
          <EstadoVazio centro>Nenhum lembrete aberto. Crie o primeiro.</EstadoVazio>
        )}
        <RodapeSecao>
          Concluir um lembrete que repete o leva para a próxima vez. O aviso chega no horário
          marcado.
          {meta.length > 0 &&
            " Refeição já marcada no dia não avisa. Para receber os da Meta, ligue as notificações da Meta em Ajustes."}
        </RodapeSecao>
        {feitos.length > 0 && (
          <section aria-label="Concluídos">
            <CabecalhoSecao titulo="Concluídos" />
            <ListaAgrupada>
              <LinhasLembretes lembretes={feitos} apagavel />
            </ListaAgrupada>
          </section>
        )}
        <RodapeSecao>
          No iPhone, as notificações só chegam com o Pentagon na Tela de Início (iOS 16.4 ou
          superior).
        </RodapeSecao>
      </div>
    </>
  );
}
