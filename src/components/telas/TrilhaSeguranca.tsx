import type { ReactNode } from "react";
import { dataNumerica, textoFaltam } from "@/lib/roadmap";
import { difDias } from "@/lib/tempo";
import type { segurancaEm } from "@/server/roadmap/compartilhamento";
import { BotaoLink } from "../ui/Botao";
import { EstadoVazio } from "../ui/EstadoVazio";
import { CabecalhoSecao, Celula } from "../ui/Lista";
import p from "../ui/Pagina.module.css";
import s from "./TrilhaSeguranca.module.css";

/**
 * Trilha Segurança em Estudos: a fase do Roadmap em que hoje cai (com as semanas leves da DevOps),
 * o portão dela e os blocos desta semana com a tarefa de cada dia. O detalhe (requisitos, cursos,
 * provas) fica no Roadmap.
 */
export function TrilhaSeguranca({
  slug,
  nome,
  estado,
  hoje,
  sessoes,
}: {
  slug: string;
  nome: string;
  estado: ReturnType<typeof segurancaEm>;
  hoje: string;
  /** Linhas da agenda (LinhaAgenda) com os blocos desta semana. */
  sessoes: ReactNode[];
}) {
  const dias = difDias(hoje, estado.portaoData);
  return (
    <section aria-labelledby="trilha-seguranca">
      <CabecalhoSecao titulo={<span id="trilha-seguranca">{nome}</span>} />
      <Celula data-area="estudos">
        <div className={p.pilha} style={{ gap: 14 }}>
          <div className={s.fase}>
            <span className={s.rotulo}>{estado.pausa ? "Semana leve" : "Fase atual"}</span>
            <span className={s.rotulo}>
              Fase {estado.numero}/{estado.total}
            </span>
            <span className={s.nome}>
              <span className={s.ponto} style={{ background: estado.cor }} aria-hidden />
              {estado.nome}
            </span>
            {estado.pausa && (
              <p className={p.meta}>
                {estado.pausa.rotulo}: o bloco das 17:30 fica leve, com o foco na prova da DevOps,
                até <span className="mono">{dataNumerica(estado.pausa.fim)}</span>.
              </p>
            )}
            <p className={p.meta}>
              Portão: {estado.portao} · <span className="mono">{textoFaltam(dias)}</span>
            </p>
          </div>
          <div className={s.fase}>
            <span className={s.rotulo}>Nesta semana</span>
            {sessoes.length ? (
              <ul className={p.lista}>{sessoes}</ul>
            ) : (
              <EstadoVazio>Nenhum bloco nesta semana.</EstadoVazio>
            )}
          </div>
          <BotaoLink href={`/trilhas/${slug}/roadmap`} pequeno>
            Ver o roadmap da Segurança
          </BotaoLink>
        </div>
      </Celula>
    </section>
  );
}
