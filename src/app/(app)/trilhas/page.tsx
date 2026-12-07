import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Icone } from "@/components/shell/icones";
import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { Celula, Linha, ListaAgrupada } from "@/components/ui/Lista";
import { CabecalhoPagina } from "@/components/ui/Pagina";
import { recebeConteudoPessoal } from "@/server/permissao";
import { exigirUsuario } from "@/server/sessao";
import { listarRoadmaps } from "@/server/servicos/roadmap";

export const metadata: Metadata = { title: "Trilhas" };

export default async function Trilhas() {
  const usuario = await exigirUsuario();
  if (recebeConteudoPessoal(usuario.email)) redirect("/plano");
  const trilhas = await listarRoadmaps();
  return (
    <>
      <CabecalhoPagina titulo="Trilhas" sobre="Fases, portões e o que falta para cada um" />
      {trilhas.length ? (
        <section aria-label="Trilhas">
          <ListaAgrupada>
            {trilhas.map((t) => (
              <Linha
                key={t.slug}
                href={`/trilhas/${t.slug}/roadmap`}
                icone={<Icone nome="trilhas" />}
                titulo={t.nome}
                subtitulo={`Roadmap · ${t.titulo}`}
                chevron
              />
            ))}
          </ListaAgrupada>
        </section>
      ) : (
        <Celula aria-label="Trilhas">
          <EstadoVazio centro>Nenhuma trilha cadastrada. Rode npm run seed:roadmap.</EstadoVazio>
        </Celula>
      )}
    </>
  );
}
