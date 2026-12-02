import type { Metadata } from "next";
import { CabecalhoDaMeta } from "@/components/telas/meta/CabecalhoDaMeta";
import { PlanoDaDieta } from "@/components/telas/meta/PlanoDaDieta";
import { exigirMetaNaPagina } from "@/server/meta/pagina";
import { exigirUsuario } from "@/server/sessao";
import { obterDieta } from "@/server/servicos/meta";

export const metadata: Metadata = { title: "Meta · Dieta" };

/** Meta, aba Dieta: o plano alimentar, igual todos os dias, com os ajustes de calorias já aplicados. */
export default async function PaginaMetaDieta() {
  const usuario = await exigirUsuario();
  await exigirMetaNaPagina(usuario.id);
  const dieta = await obterDieta(usuario.id);
  return (
    <>
      <CabecalhoDaMeta sobre="Plano diário · todos os dias" titulo="Dieta" />
      <PlanoDaDieta dieta={dieta} />
    </>
  );
}
