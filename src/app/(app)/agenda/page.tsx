import type { Metadata } from "next";
import { Agenda } from "@/components/telas/Agenda";
import { BotaoNovo } from "@/components/telas/agenda/BotaoNovo";
import { resolverDia } from "@/components/telas/agenda/dia";
import { CabecalhoPagina } from "@/components/ui/Pagina";
import { addDias, dataCurta, hojeLocal } from "@/lib/tempo";
import { exigirUsuario } from "@/server/sessao";
import { agenda, semanaDe } from "@/server/servicos/agenda";
import { obterAjustes } from "@/server/servicos/ajustes";

export const metadata: Metadata = { title: "Agenda" };

export default async function PaginaAgenda({ searchParams }: PageProps<"/agenda">) {
  const usuario = await exigirUsuario();
  const { fuso } = await obterAjustes(usuario.id);
  const { dia: diaPedido, semana } = await searchParams;
  const hoje = hojeLocal(new Date(), fuso);
  // Valores repetidos na URL (?dia=a&dia=b) são lista: valem como ausentes.
  const texto = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const dia = resolverDia({ dia: texto(diaPedido), semana: texto(semana) }, hoje);
  // A semana do dia é a que o servidor carrega: trocar de dia dentro dela não busca nada.
  const intervalo = semanaDe(dia);
  const dados = await agenda(usuario.id, intervalo);
  const ano = intervalo.ate.slice(0, 4);

  return (
    <>
      <CabecalhoPagina
        sobre={`Semana de ${dataCurta(intervalo.de)} a ${dataCurta(addDias(intervalo.de, 6))} de ${ano}`}
        titulo="Agenda"
        botoes={<BotaoNovo />}
      />
      <Agenda
        de={intervalo.de}
        diaInicial={dia}
        hoje={hoje}
        fuso={dados.fuso}
        ocorrencias={[...dados.ocorrencias, ...dados.treinos].map((o) => ({
          chave: o.chave,
          origem: o.origem,
          eventId: o.eventId,
          dataOriginal: o.dataOriginal,
          recorrente: o.recorrente,
          titulo: o.titulo,
          areaId: o.areaId,
          local: o.local,
          inicio: o.inicio.toISOString(),
          fim: o.fim.toISOString(),
          diaInteiro: o.diaInteiro,
          movida: o.movida,
          noEstagio: o.noEstagio,
          detalhe: o.detalhe,
        }))}
        prazos={dados.prazos.map((p) => ({
          id: p.id,
          tipo: p.tipo,
          titulo: p.titulo,
          sigla: p.sigla,
          entregaEm: p.entregaEm.toISOString(),
        }))}
      />
    </>
  );
}
