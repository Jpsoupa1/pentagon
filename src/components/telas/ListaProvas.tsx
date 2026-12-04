import Link from "next/link";
import { TIPO_AVALIACAO_NOME } from "@/lib/dominio";
import { DIAS_CURTOS, diaDaSemana, partesLocais } from "@/lib/tempo";
import type { AvaliacaoLista } from "@/server/servicos/avaliacoes";
import { Contagem } from "../ui/Contagem";
import { CabecalhoSecao, ListaAgrupada } from "../ui/Lista";
import s from "./ListaProvas.module.css";

export type AbaProvas = "proximas" | "feitas" | "notas";

/** Endereço da tela numa aba, com a avaliação aberta no detalhe se houver. A aba Próximas é a padrão e fica sem parâmetro. */
export function hrefProvas(aba: AbaProvas, item?: string) {
  const params = new URLSearchParams();
  if (aba !== "proximas") params.set("aba", aba);
  if (item) params.set("item", item);
  const query = params.toString();
  return query ? `/provas?${query}` : "/provas";
}

/** Um grupo de avaliações numa lista agrupada, com o título da seção e a contagem. Grupo vazio não aparece. */
export function GrupoProvas({
  titulo,
  itens,
  aba,
  fuso,
  agora,
  selecionadaId,
}: {
  titulo: string;
  itens: AvaliacaoLista[];
  aba: AbaProvas;
  fuso: string;
  agora: Date;
  selecionadaId?: string;
}) {
  if (!itens.length) return null;
  return (
    <section aria-label={titulo}>
      <CabecalhoSecao titulo={titulo} nivel={3} />
      <ListaAgrupada>
        {itens.map((a) => {
          const { data } = partesLocais(a.entregaEm, fuso);
          return (
            <li key={a.id} className={s.linha}>
              <Link
                href={hrefProvas(aba, a.id)}
                className={s.corpo}
                aria-current={a.id === selecionadaId ? "page" : undefined}
              >
                <span className={s.data} data-area="provas" aria-hidden>
                  <span className={s.diaSemana}>{DIAS_CURTOS[diaDaSemana(data)]}</span>
                  <span className={s.dia}>{Number(data.slice(8))}</span>
                </span>
                <span className={s.texto}>
                  <span className={s.titulo}>{a.titulo}</span>
                  <span className={s.detalhe}>
                    {TIPO_AVALIACAO_NOME[a.tipo]}
                    {a.sigla ? ` · ${a.sigla}` : ""}
                    {a.peso !== null ? ` · peso ${a.peso}` : ""}
                  </span>
                </span>
                {aba === "notas" ? (
                  <span className={s.nota}>{a.nota}</span>
                ) : (
                  !a.concluidaEm && <Contagem alvo={a.entregaEm} agora={agora} fuso={fuso} />
                )}
              </Link>
            </li>
          );
        })}
      </ListaAgrupada>
    </section>
  );
}
