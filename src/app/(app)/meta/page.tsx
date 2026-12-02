import type { Metadata } from "next";
import { CabecalhoDaMeta } from "@/components/telas/meta/CabecalhoDaMeta";
import { MetaHoje } from "@/components/telas/meta/MetaHoje";
import { PilulaDePeso } from "@/components/telas/meta/PilulaDePeso";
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
  return (
    <>
      <CabecalhoDaMeta
        sobre={semana > 0 ? `${DIAS[hoje.dia_semana]} · Semana ${semana}` : DIAS[hoje.dia_semana]}
        titulo="Meta"
        direita={
          <PilulaDePeso
            pesoKg={hoje.peso_atual?.peso_kg ?? null}
            alvoKg={hoje.meta_ativa.alvo_kg}
          />
        }
      />
      <MetaHoje key={hoje.data} hoje={hoje} />
    </>
  );
}
