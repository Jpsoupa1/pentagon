import type { Metadata } from "next";
import Link from "next/link";
import s from "@/components/telas/aulas/Aulas.module.css";
import { LinhaDeHorario } from "@/components/telas/aulas/LinhaDeHorario";
import { BotaoApagar, NovaDisciplina, RegistrarFalta } from "@/components/telas/Acoes";
import { Contagem } from "@/components/ui/Contagem";
import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { Celula, CabecalhoSecao, Linha, ListaAgrupada } from "@/components/ui/Lista";
import { CabecalhoPagina, layout } from "@/components/ui/Pagina";
import { TIPO_AVALIACAO_NOME } from "@/lib/dominio";
import { dataCurta, DIAS, DIAS_CURTOS, horaLocal, partesLocais } from "@/lib/tempo";
import { alvoDeEdicao } from "@/lib/alvo";
import { idSchema } from "@/server/api";
import { exigirUsuario } from "@/server/sessao";
import { obterAjustes } from "@/server/servicos/ajustes";
import { gradeDasDisciplinas, proximasAulas, type HorarioAula } from "@/server/servicos/aulas";
import { detalheDisciplina, listarDisciplinas } from "@/server/servicos/disciplinas";

export const metadata: Metadata = { title: "Aulas" };

function horarioCurto(h: HorarioAula[]) {
  return h.map((x) => `${DIAS_CURTOS[x.diaSemana]} ${x.inicio}`).join(" · ");
}

export default async function Aulas({ searchParams }: PageProps<"/aulas">) {
  const usuario = await exigirUsuario();
  const { fuso } = await obterAjustes(usuario.id);
  const [disciplinas, grade] = await Promise.all([
    listarDisciplinas(usuario.id),
    gradeDasDisciplinas(usuario.id),
  ]);
  const { d } = await searchParams;
  const selecionada = idSchema.safeParse(d).success
    ? disciplinas.find((x) => x.id === d)
    : disciplinas[0];

  return (
    <>
      <CabecalhoPagina
        titulo="Aulas"
        sobre={`${disciplinas.length} disciplinas`}
        botoes={<NovaDisciplina noTopo />}
      />
      {!disciplinas.length ? (
        <Celula>
          <EstadoVazio centro>Nenhuma aula cadastrada. Adicione a primeira.</EstadoVazio>
        </Celula>
      ) : (
        <div className={layout.listaDetalhe}>
          <section aria-label="Disciplinas">
            <ListaAgrupada>
              {disciplinas.map((x) => (
                <li key={x.id} className={s.linha}>
                  <Link
                    href={`/aulas?d=${x.id}`}
                    className={s.corpo}
                    aria-current={x.id === selecionada?.id ? "page" : undefined}
                    data-area="aulas"
                  >
                    <span className={s.rotulo}>{x.sigla.slice(0, 4)}</span>
                    <span className={s.texto}>
                      <span className={s.titulo}>{x.nome}</span>
                      <span className={s.detalhe}>
                        {horarioCurto(grade.filter((g) => g.subjectId === x.id)) || "Sem horário"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ListaAgrupada>
          </section>
          {selecionada && (
            <Detalhe userId={usuario.id} id={selecionada.id} fuso={fuso} grade={grade} />
          )}
        </div>
      )}
    </>
  );
}

async function Detalhe({
  userId,
  id,
  fuso,
  grade,
}: {
  userId: string;
  id: string;
  fuso: string;
  grade: HorarioAula[];
}) {
  const [det, proximas] = await Promise.all([
    detalheDisciplina(userId, id),
    proximasAulas(userId, id, fuso),
  ]);
  const agora = new Date();
  const proximaAvaliacao = det.avaliacoes.find((a) => !a.concluidaEm && a.entregaEm >= agora);
  const daDisciplina = grade.filter((g) => g.subjectId === id);
  const { disciplina } = det;

  return (
    <div className={layout.pilha}>
      <Celula aria-label={disciplina.nome}>
        <div className={s.topo}>
          <h2 className={s.nome}>{disciplina.nome}</h2>
          <span className={s.acoes}>
            <RegistrarFalta disciplinaId={disciplina.id} />
            <NovaDisciplina editar={disciplina} />
          </span>
        </div>
        <p className={s.apoio}>
          {disciplina.professor || "Professor não informado"} ·{" "}
          {disciplina.sala || "Sala não informada"}
        </p>
        <div className={s.numeros}>
          <div className={s.numero}>
            <span>Faltas</span>
            <strong>
              {det.faltasUsadas}/{disciplina.limiteFaltas || "—"}
            </strong>
          </div>
          <div className={s.numero}>
            <span>Média parcial</span>
            <strong>{det.media === null ? "—" : det.media.toFixed(1).replace(".", ",")}</strong>
          </div>
          <div className={s.numero}>
            <span>Próxima avaliação</span>
            <strong className={s.textoNumero}>
              {proximaAvaliacao ? <Contagem alvo={proximaAvaliacao.entregaEm} fuso={fuso} /> : "—"}
            </strong>
          </div>
        </div>
      </Celula>
      {det.faltas.length > 0 && (
        <section aria-label="Faltas registradas">
          <CabecalhoSecao titulo="Faltas registradas" nivel={3} />
          <ListaAgrupada>
            {det.faltas.map((x) => (
              <Linha
                key={x.id}
                titulo={dataCurta(x.data)}
                subtitulo={`${x.quantidade} ${x.quantidade === 1 ? "aula" : "aulas"}`}
                fim={
                  <BotaoApagar
                    url={`/api/faltas/${x.id}`}
                    rotulo={`Apagar falta de ${dataCurta(x.data)}`}
                  />
                }
              />
            ))}
          </ListaAgrupada>
        </section>
      )}
      <div className={layout.duas}>
        <section aria-label="Próximas aulas">
          <CabecalhoSecao titulo="Próximas aulas" nivel={3} />
          {proximas.length ? (
            <ListaAgrupada>
              {proximas.map((o) => (
                <LinhaDeHorario
                  key={o.chave}
                  dia={dataCurta(partesLocais(o.inicio, fuso).data)}
                  horario={`${DIAS[partesLocais(o.inicio, fuso).diaSemana]}, ${horaLocal(o.inicio, fuso)}`}
                  local={o.local ?? undefined}
                  editar={alvoDeEdicao(o)}
                />
              ))}
            </ListaAgrupada>
          ) : (
            <Celula>
              <EstadoVazio>Nenhuma aula marcada nas próximas semanas.</EstadoVazio>
            </Celula>
          )}
        </section>
        <section aria-label="Grade da semana">
          <CabecalhoSecao titulo="Grade da semana" nivel={3} />
          {daDisciplina.length ? (
            <ListaAgrupada>
              {daDisciplina.map((g, i) => (
                <LinhaDeHorario
                  key={i}
                  dia={DIAS_CURTOS[g.diaSemana]}
                  horario={`${g.inicio} – ${g.fim}`}
                  local={g.local ?? undefined}
                />
              ))}
            </ListaAgrupada>
          ) : (
            <Celula>
              <EstadoVazio>
                Sem horário. Crie um compromisso de Aulas ligado a esta disciplina.
              </EstadoVazio>
            </Celula>
          )}
        </section>
      </div>
      <section aria-label="Avaliações">
        <CabecalhoSecao titulo="Avaliações" nivel={3} />
        {det.avaliacoes.length ? (
          <ListaAgrupada>
            {det.avaliacoes.map((a) => (
              <Linha
                key={a.id}
                href={`/provas?item=${a.id}`}
                titulo={a.titulo}
                subtitulo={`${TIPO_AVALIACAO_NOME[a.tipo]} · peso ${a.peso ?? "—"} · nota ${a.nota ?? "—"}`}
                fim={<Contagem alvo={a.entregaEm} fuso={fuso} />}
                chevron
              />
            ))}
          </ListaAgrupada>
        ) : (
          <Celula>
            <EstadoVazio>Nenhuma avaliação desta disciplina.</EstadoVazio>
          </Celula>
        )}
      </section>
    </div>
  );
}
