import type { Metadata } from "next";
import { BotaoNovoDaArea } from "@/components/telas/BotaoNovoDaArea";
import { EmAndamento } from "@/components/telas/estagio/EmAndamento";
import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { LinhaAgenda } from "@/components/ui/LinhaAgenda";
import { Celula, CabecalhoSecao } from "@/components/ui/Lista";
import { CabecalhoPagina, layout } from "@/components/ui/Pagina";
import { alvoDeEdicao } from "@/lib/alvo";
import { estagioEmAndamento } from "@/lib/estagio-em-andamento";
import { horaTexto } from "@/lib/pentagono-dia";
import { DIAS_CURTOS, hojeLocal, horaLocal, partesLocais } from "@/lib/tempo";
import { exigirUsuario } from "@/server/sessao";
import { agenda, semanaDe } from "@/server/servicos/agenda";
import { obterAjustes } from "@/server/servicos/ajustes";
import { feriadosEntre } from "@/server/servicos/feriados";

export const metadata: Metadata = { title: "Estágio" };

export default async function Estagio() {
  const usuario = await exigirUsuario();
  const { fuso } = await obterAjustes(usuario.id);
  const agora = new Date();
  const hoje = hojeLocal(agora, fuso);
  const [dados, feriados] = await Promise.all([
    agenda(usuario.id, semanaDe(hoje)),
    feriadosEntre(usuario.id, hoje, hoje),
  ]);
  const turnos = dados.ocorrencias.filter((o) => o.areaId === "estagio");

  const local = partesLocais(agora, fuso);
  const emAndamento = estagioEmAndamento({
    minutosAgora: local.minutos,
    diaSemana: local.diaSemana,
    feriadoDeEstagio: feriados.some((f) => f.areasCanceladas.includes("estagio")),
  });
  // O que está acontecendo agora, se o expediente de hoje está cadastrado.
  const atual = turnos.find(
    (o) =>
      !o.diaInteiro && o.inicio.getTime() <= agora.getTime() && agora.getTime() < o.fim.getTime(),
  );

  return (
    <>
      <CabecalhoPagina
        titulo="Estágio"
        sobre="Codevasf"
        botoes={<BotaoNovoDaArea area="estagio" />}
      />
      <div className={layout.pilha}>
        {emAndamento && (
          <EmAndamento
            titulo={atual?.titulo ?? "Expediente do estágio"}
            descricao={atual?.detalhe}
            etiquetas={
              atual
                ? [
                    `${horaTexto(partesLocais(atual.inicio, fuso).minutos)} às ${horaTexto(partesLocais(atual.fim, fuso).minutos)}`,
                    ...(atual.local ? [atual.local] : []),
                  ]
                : ["7h30 às 12h00"]
            }
          />
        )}
        <section aria-labelledby="expediente">
          <CabecalhoSecao titulo={<span id="expediente">Expediente da semana</span>} />
          <Celula data-area="estagio">
            {turnos.length ? (
              <ul className={layout.lista}>
                {turnos.map((o) => (
                  <LinhaAgenda
                    key={o.chave}
                    hora={DIAS_CURTOS[partesLocais(o.inicio, fuso).diaSemana]}
                    area="estagio"
                    titulo={o.titulo}
                    meta={`${horaLocal(o.inicio, fuso)} – ${horaLocal(o.fim, fuso)}${o.local ? ` · ${o.local}` : ""}`}
                    editar={alvoDeEdicao(o)}
                  />
                ))}
              </ul>
            ) : (
              <EstadoVazio>
                Nenhum expediente cadastrado. Crie um compromisso na área Estágio.
              </EstadoVazio>
            )}
          </Celula>
        </section>
      </div>
    </>
  );
}
