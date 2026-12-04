import type { Metadata } from "next";
import { CabecalhoDaMeta } from "@/components/telas/meta/CabecalhoDaMeta";
import { MetaHoje } from "@/components/telas/meta/MetaHoje";
import { formatarKg } from "@/lib/meta/formato";
import { semanaDaMeta } from "@/lib/meta/tempo";
import { DIAS } from "@/lib/tempo";
import { exigirMetaNaPagina } from "@/server/meta/pagina";
import { exigirUsuario } from "@/server/sessao";
import { obterHoje } from "@/server/servicos/meta";

export const metadata: Metadata = { title: "Meta" };

/** Meta, aba Hoje. O dia é o de São Paulo, escolhido no servidor: à 0h o dia novo começa zerado. */
export default async function PaginaMetaHoje() {
  const usuario = await exigirUsuario();
  await exigirMetaNaPagina(usuario.id);
  const hoje = await obterHoje(usuario.id);
  const semana = semanaDaMeta(hoje.data);
  const partes = [
    DIAS[hoje.dia_semana],
    semana > 0 ? `Semana ${semana}` : null,
    hoje.peso_atual ? `${formatarKg(hoje.peso_atual.peso_kg)} kg` : null,
  ];
  const sobretitulo = partes.filter(Boolean).join(" · ");
  return (
    <>
      <CabecalhoDaMeta sobre={sobretitulo} titulo="Meta" />
      <MetaHoje key={hoje.data} hoje={hoje} />
    </>
  );
}
