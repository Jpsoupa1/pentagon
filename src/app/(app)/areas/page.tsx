import type { Metadata } from "next";
import { Icone } from "@/components/shell/icones";
import s from "@/components/telas/areas/Areas.module.css";
import { Linha, ListaAgrupada } from "@/components/ui/Lista";
import { CabecalhoPagina, layout } from "@/components/ui/Pagina";
import { AREAS } from "@/lib/areas";
import type { AreaId } from "@/lib/dominio";
import { duracaoTexto } from "@/lib/tempo";
import { recebeConteudoPessoal } from "@/server/permissao";
import { exigirUsuario } from "@/server/sessao";
import { resumoNavegacao } from "@/server/servicos/navegacao";

export const metadata: Metadata = { title: "Áreas" };

const DESTINO: Record<AreaId, string> = {
  aulas: "/aulas",
  provas: "/provas",
  estudos: "/estudos",
  estagio: "/estagio",
  pessoal: "/agenda",
  meta: "/meta",
};

export default async function Areas() {
  const usuario = await exigirUsuario();
  const { minutosPorArea } = await resumoNavegacao(usuario.id);
  const dono = recebeConteudoPessoal(usuario.email);
  return (
    <>
      <CabecalhoPagina titulo="Áreas" sobre="Os cinco lados da semana" />
      <div className={layout.pilha}>
        <section aria-label="Áreas">
          <ListaAgrupada>
            {AREAS.map((a) => (
              <Linha
                key={a.id}
                href={dono && a.id === "estudos" ? "/plano" : DESTINO[a.id]}
                icone={<span className={s.ponto} data-area={a.id} />}
                titulo={a.nome}
                subtitulo={`${duracaoTexto(minutosPorArea[a.id])} nesta semana`}
                chevron
              />
            ))}
          </ListaAgrupada>
        </section>
        <section aria-label="Mais">
          <ListaAgrupada>
            {dono ? (
              <Linha href="/plano" icone={<Icone nome="plano" />} titulo="Plano" chevron />
            ) : (
              <Linha href="/trilhas" icone={<Icone nome="trilhas" />} titulo="Trilhas" chevron />
            )}
            <Linha href="/cards" icone={<Icone nome="cards" />} titulo="Cards" chevron />
            <Linha href="/voz" icone={<Icone nome="microfone" />} titulo="Assistente" chevron />
            <Linha
              href="/lembretes"
              icone={<Icone nome="lembretes" />}
              titulo="Lembretes"
              chevron
            />
            <Linha href="/ajustes" icone={<Icone nome="ajustes" />} titulo="Ajustes" chevron />
          </ListaAgrupada>
        </section>
      </div>
    </>
  );
}
