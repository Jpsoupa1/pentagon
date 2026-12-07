import type { Metadata } from "next";
import { SemPlano } from "@/components/telas/plano/SemPlano";
import { BotaoLink } from "@/components/ui/Botao";
import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { Celula, Linha, ListaAgrupada } from "@/components/ui/Lista";
import { CabecalhoPagina } from "@/components/ui/Pagina";
import { exigirUsuario } from "@/server/sessao";
import { listarArquivadas } from "@/server/servicos/arquivadas";
import { estadoDoPlano } from "@/server/servicos/plano";

export const metadata: Metadata = { title: "Trilhas arquivadas" };

/** Lista só de leitura: o que o plano tirou de circulação. Nada aqui reativa. */
export default async function PaginaTrilhasArquivadas() {
  const usuario = await exigirUsuario();
  const { plano } = await estadoDoPlano(usuario.id);
  if (!plano) return <SemPlano />;
  const itens = await listarArquivadas(usuario.id);
  return (
    <>
      <CabecalhoPagina titulo="Trilhas arquivadas" sobre="Plano" />
      {itens.length ? (
        <section aria-label="Itens arquivados">
          <ListaAgrupada>
            {itens.map((i) => (
              <Linha key={i.id} titulo={i.nome} subtitulo={`arquivado em ${i.arquivadoEm}`} />
            ))}
          </ListaAgrupada>
        </section>
      ) : (
        <Celula>
          <EstadoVazio acao={<BotaoLink href="/plano">Voltar ao plano</BotaoLink>}>
            Nenhuma trilha arquivada.
          </EstadoVazio>
        </Celula>
      )}
    </>
  );
}
