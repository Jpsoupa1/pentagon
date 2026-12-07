"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  LIMITE_TEXTO_PEDIDO,
  MENSAGEM_FORA_DO_ESCOPO,
  MENSAGEM_PARTE_IGNORADA,
  MENSAGEM_SEM_CREDITOS,
  ROTULO_DA_ACAO,
  SUGESTOES_DE_PEDIDO,
  type AcaoVisivel,
  type ExecucaoVisivel,
  type PropostaDoPlano,
} from "@/lib/assistente";
import { AREA_POR_ID } from "@/lib/areas";
import { Icone } from "@/components/shell/icones";
import { useReconhecimento, vozDisponivel } from "./reconhecimento";
import { tileDaAcao } from "./tile";
import s from "./ModoVoz.module.css";

type Fase =
  | { nome: "pronto" }
  | { nome: "ouvindo" }
  | { nome: "digitando" }
  | { nome: "pensando"; texto: string }
  | { nome: "resultado"; execucao: ExecucaoVisivel; avisos: string[] }
  | { nome: "erro"; texto: string; mensagem: string };

type Decisao = "desfazer" | "confirmar" | "mover" | "manter";

type Agir = (acao: AcaoVisivel, o: Decisao, corpo?: Record<string, unknown>) => void;

const ESCOPO = "Só ações dentro do Pentagon";

/** GET sem corpo; POST com corpo. A API do assistente nunca entra na fila offline. */
async function chamar<T>(url: string, corpo?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: corpo === undefined ? "GET" : "POST",
    headers: corpo === undefined ? undefined : { "Content-Type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (r.status === 204) return undefined as T;
  const json = await r.json().catch(() => ({}));
  if (!r.ok) {
    const erro = new Error(json.erro ?? "Não foi possível falar com o assistente.");
    (erro as Error & { codigo?: string }).codigo = json.codigo;
    throw erro;
  }
  return json as T;
}

const nada = () => () => {};

/** Sheet de vidro que sobe do rodapé. Fica montada entre as fases: a subida acontece uma vez. */
function Folha({ children }: { children: ReactNode }) {
  return (
    <div className={s.tela}>
      <section className={`${s.folha} glass--sheet`} aria-label="Assistente Pentagon">
        <span className={s.alca} aria-hidden />
        <header className={s.cabeca}>
          <span className={s.titulo}>Assistente Pentagon</span>
          <Link href="/" className={s.fechar} aria-label="Fechar e voltar para Hoje">
            <Icone nome="mais" tamanho={18} className={s.iconeFechar} />
          </Link>
        </header>
        {children}
      </section>
    </div>
  );
}

/** Barras de onda. Só existem enquanto escuta; com movimento reduzido ficam paradas. */
function Onda() {
  const alturas = [20, 32, 26, 36, 22, 30];
  return (
    <div className={s.onda} aria-hidden>
      {alturas.map((h, i) => (
        <span key={i} style={{ height: h, animationDelay: `${-0.2 * i}s` }} />
      ))}
    </div>
  );
}

/** Linha de baixo: onda (só ouvindo), botão redondo de 64 px com anel e a frase do escopo. */
function Controle({
  onda,
  legenda,
  children,
}: {
  onda?: boolean;
  legenda: string;
  children: ReactNode;
}) {
  return (
    <div className={s.controle}>
      {onda ? <Onda /> : <span className={s.ondaVazia} aria-hidden />}
      {children}
      <span className={s.legenda}>{legenda}</span>
    </div>
  );
}

function Sugestoes({ aoEscolher }: { aoEscolher: (t: string) => void }) {
  return (
    <ul className={s.sugestoes}>
      {SUGESTOES_DE_PEDIDO.map((t) => (
        <li key={t}>
          <button type="button" className={s.sugestao} onClick={() => aoEscolher(t)}>
            “{t}”
          </button>
        </li>
      ))}
    </ul>
  );
}

function VocePediu({ texto }: { texto: string }) {
  return (
    <section aria-label="Você pediu">
      <h2 className={`tx-secao ${s.rotulo}`}>Você pediu</h2>
      <p className={s.fala}>“{texto}”</p>
    </section>
  );
}

function ChipArea({ areaId }: { areaId: AcaoVisivel["areaId"] }) {
  const area = areaId ? AREA_POR_ID[areaId] : null;
  return (
    <span className={s.chip}>
      <span className={s.ponto} style={{ background: area?.cor ?? "var(--faint)" }} />
      {area?.curto ?? "Lembrete"}
    </span>
  );
}

/**
 * Concluir conteúdo do plano: escolha entre os atuais quando a trilha não ficou definida e, em
 * prova por nota, o campo da nota (a nota dita já aparece no cartão). Quem decide é o servidor.
 */
function ConclusaoDoPlano({
  acao,
  plano,
  ocupado,
  aoAgir,
}: {
  acao: AcaoVisivel;
  plano: PropostaDoPlano;
  ocupado: boolean;
  aoAgir: Agir;
}) {
  const [codigo, setCodigo] = useState<string | null>(
    plano.definido ? plano.itens[0]?.codigo : null,
  );
  // A nota dita vem preenchida e pode ser corrigida antes do Confirmar.
  const [nota, setNota] = useState(plano.notaDita === null ? "" : String(plano.notaDita));
  const [aprovado, setAprovado] = useState(false);
  const item = plano.itens.find((i) => i.codigo === codigo) ?? null;
  const avaliacao = item?.avaliacao ?? null;
  const pedeNota = avaliacao?.tipo === "nota";
  const pronto =
    !!item && (!pedeNota || nota.trim() !== "") && (avaliacao?.tipo !== "aprovacao" || aprovado);

  function confirmar() {
    if (!item) return;
    aoAgir(acao, "confirmar", {
      ...(plano.definido ? {} : { codigo: item.codigo }),
      ...(pedeNota ? { nota: Number(nota) } : {}),
      ...(avaliacao?.tipo === "aprovacao" ? { aprovado } : {}),
    });
  }

  return (
    <>
      {!plano.definido && (
        <fieldset className={s.escolha}>
          <legend className={s.rotulo}>Qual conteúdo você terminou?</legend>
          {plano.itens.map((i) => (
            <label key={i.codigo} className={s.opcao}>
              <input
                type="radio"
                name={`conteudo-${acao.id}`}
                checked={codigo === i.codigo}
                onChange={() => setCodigo(i.codigo)}
              />
              <span className={s.itemTexto}>
                <strong>
                  {i.codigo}. {i.titulo}
                </strong>
                <span className={s.mono}>{i.criterio}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {pedeNota && (
        <label className={s.opcao}>
          <span className={s.itemTexto}>
            <span className={s.mono}>Nota da prova (0 a 100)</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              className={s.numero}
              value={nota}
              onChange={(ev) => setNota(ev.target.value)}
            />
          </span>
        </label>
      )}
      {avaliacao?.tipo === "aprovacao" && (
        <label className={s.opcao}>
          <input
            type="checkbox"
            checked={aprovado}
            onChange={(ev) => setAprovado(ev.target.checked)}
          />
          <span>Fui aprovado</span>
        </label>
      )}
      <div className={s.linhaBotoes}>
        <button
          type="button"
          className={s.laranja}
          disabled={ocupado || !pronto}
          onClick={confirmar}
        >
          Confirmar
        </button>
        <button
          type="button"
          className={s.secundario}
          disabled={ocupado}
          onClick={() => aoAgir(acao, "desfazer")}
        >
          Agora não
        </button>
      </div>
    </>
  );
}

function CartaoAcao({
  acao,
  ocupado,
  aoAgir,
}: {
  acao: AcaoVisivel;
  ocupado: boolean;
  aoAgir: Agir;
}) {
  const inativa = acao.status === "desfeita" || acao.status === "descartada";
  const proposta = acao.status === "proposta";
  const tile = tileDaAcao(acao);
  return (
    <article className={s.acao} data-inativa={inativa || undefined} aria-label={acao.titulo}>
      <div className={s.acaoLinha}>
        <span className={s.tile} style={{ background: tile.cor }} data-tile={tile.variante}>
          <Icone nome={tile.icone} tamanho={15} strokeWidth={2.6} />
        </span>
        <div className={s.acaoCorpo}>
          {/* Ação antiga mantém o selo de texto; proposta de apagar sempre o mostra. */}
          {(!tile.meta || proposta) && (
            <div className={s.acaoTopo}>
              <span className={s.tipo} data-tipo={acao.tipo}>
                {proposta ? (acao.plano ? "CONCLUIR?" : "APAGAR?") : ROTULO_DA_ACAO[acao.tipo]}
              </span>
              <ChipArea areaId={acao.areaId} />
            </div>
          )}
          <h3 className={s.acaoTitulo}>{acao.titulo}</h3>
          {acao.campos.map((c) => (
            <p key={c.rotulo} className={s.campo}>
              <span className={s.campoRotulo}>{c.rotulo}</span>
              {c.antes && <del className={s.antes}>{c.antes}</del>}
              {c.antes && c.depois && <span aria-hidden> → </span>}
              {c.depois && <span className={s.depois}>{c.depois}</span>}
            </p>
          ))}
        </div>
        <span className={s.acaoEstado}>
          {acao.status === "feita" && (
            <button
              type="button"
              className={s.desfazer}
              disabled={ocupado}
              onClick={() => aoAgir(acao, "desfazer")}
            >
              Desfazer
            </button>
          )}
          {acao.status === "desfeita" && <span className={s.estado}>Desfeito</span>}
          {acao.status === "descartada" && <span className={s.estado}>Mantido</span>}
        </span>
      </div>
      {proposta && acao.plano && (
        <ConclusaoDoPlano acao={acao} plano={acao.plano} ocupado={ocupado} aoAgir={aoAgir} />
      )}
      {proposta && !acao.plano && (
        <div className={s.linhaBotoes}>
          <button
            type="button"
            className={s.perigo}
            disabled={ocupado}
            onClick={() => aoAgir(acao, "confirmar")}
          >
            Confirmar
          </button>
          <button
            type="button"
            className={s.secundario}
            disabled={ocupado}
            onClick={() => aoAgir(acao, "desfazer")}
          >
            Não apagar
          </button>
        </div>
      )}
    </article>
  );
}

/** Choques de horário de uma ação feita. Ficam visíveis mesmo com a lista "O que eu fiz" oculta. */
function Conflitos({
  acao,
  ocupado,
  aoAgir,
}: {
  acao: AcaoVisivel;
  ocupado: boolean;
  aoAgir: (acao: AcaoVisivel, o: Decisao) => void;
}) {
  if (acao.status !== "feita") return null;
  return acao.conflitos.map((c, i) => (
    <aside key={i} className={s.conflito} aria-label="Conflito de horário">
      <h3>Choque de horário</h3>
      <p>
        Não mexi em <strong>{c.titulo}</strong> ({c.horario}): continua no mesmo horário e agora
        coincide com {acao.titulo}.
      </p>
      {acao.conflitoDecisao ? (
        <p className={s.decisao}>
          {acao.conflitoDecisao === "movido"
            ? "Resolvido: movi como você pediu (veja abaixo)."
            : "Ficou assim, como você escolheu."}
        </p>
      ) : (
        i === 0 && (
          <div className={s.linhaBotoes}>
            {c.correcao && (
              <button
                type="button"
                className={s.laranja}
                disabled={ocupado}
                onClick={() => aoAgir(acao, "mover")}
              >
                {c.correcao}
              </button>
            )}
            <button
              type="button"
              className={s.secundario}
              disabled={ocupado}
              onClick={() => aoAgir(acao, "manter")}
            >
              Deixar assim
            </button>
          </div>
        )
      )}
    </aside>
  ));
}

function tituloDoResultado(e: ExecucaoVisivel) {
  const feitas = e.acoes.filter((a) => a.status === "feita" || a.status === "desfeita").length;
  const propostas = e.acoes.filter((a) => a.status === "proposta").length;
  if (feitas) return `Pronto. Fiz ${feitas} ${feitas === 1 ? "alteração" : "alterações"}.`;
  if (propostas) return "Preciso da sua confirmação.";
  return "Não consegui fazer isso.";
}

export function ModoVoz({
  textoInicial,
  execucaoInicial,
  mostrarFeito,
}: {
  textoInicial: string | null;
  execucaoInicial: ExecucaoVisivel | null;
  /** Ajuste `assistente_mostrar_feito`: desligado, a lista "O que eu fiz" não aparece. */
  mostrarFeito: boolean;
}) {
  const [fase, setFase] = useState<Fase>(
    execucaoInicial
      ? { nome: "resultado", execucao: execucaoInicial, avisos: [] }
      : { nome: "pronto" },
  );
  const [rascunho, setRascunho] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  // Só no navegador dá para saber se há reconhecimento de fala (no servidor, presume que não).
  const comVoz = useSyncExternalStore(nada, vozDisponivel, () => false);
  const campo = useRef<HTMLTextAreaElement>(null);

  const enviar = useCallback(async (texto: string) => {
    const t = texto.trim();
    if (!t) return setFase({ nome: "pronto" });
    setFase({ nome: "pensando", texto: t });
    try {
      const execucao = await chamar<ExecucaoVisivel>("/api/assistente", { texto: t });
      setFase({ nome: "resultado", execucao, avisos: [] });
      setRascunho("");
      // Recarregar a página mostra o mesmo resultado, sem refazer o pedido.
      window.history.replaceState(null, "", `/voz?execucao=${execucao.id}`);
    } catch (e) {
      const codigo = (e as { codigo?: string }).codigo;
      setFase({
        nome: "erro",
        texto: t,
        mensagem: codigo === "sem_creditos" ? MENSAGEM_SEM_CREDITOS : (e as Error).message,
      });
    }
  }, []);

  const escuta = useReconhecimento(
    useCallback((t: string) => (t ? enviar(t) : setFase({ nome: "pronto" })), [enviar]),
    useCallback((motivo: string) => {
      setAviso(
        motivo === "not-allowed" || motivo === "service-not-allowed"
          ? "Sem acesso ao microfone. Use o ditado do teclado."
          : "Não deu para ouvir aqui. Use o ditado do teclado.",
      );
      setFase({ nome: "digitando" });
    }, []),
  );

  // Atalho da tela bloqueada: chega com o texto já ditado pelo iOS e envia na hora.
  const jaEnviou = useRef(false);
  useEffect(() => {
    if (!textoInicial || jaEnviou.current) return;
    jaEnviou.current = true;
    window.history.replaceState(null, "", "/voz");
    void enviar(textoInicial);
  }, [textoInicial, enviar]);

  useEffect(() => {
    if (fase.nome === "digitando") campo.current?.focus();
  }, [fase.nome]);

  function falar() {
    setAviso(null);
    if (comVoz) {
      setFase({ nome: "ouvindo" });
      escuta.ouvir();
    } else {
      setFase({ nome: "digitando" });
    }
  }

  const agir: Agir = async (acao, o, corpo) => {
    if (fase.nome !== "resultado") return;
    setOcupado(true);
    setAviso(null);
    try {
      if (o === "mover" || o === "manter")
        await chamar(`/api/assistente/acoes/${acao.id}/conflito`, { decisao: o });
      else await chamar(`/api/assistente/acoes/${acao.id}/${o}`, corpo ?? {});
      const execucao = await chamar<ExecucaoVisivel>(
        `/api/assistente/execucoes/${fase.execucao.id}`,
      );
      setFase({ nome: "resultado", execucao, avisos: [] });
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };

  async function desfazerTudo() {
    if (fase.nome !== "resultado") return;
    setOcupado(true);
    try {
      const r = await chamar<{ avisos: string[]; execucao: ExecucaoVisivel }>(
        `/api/assistente/execucoes/${fase.execucao.id}/desfazer`,
        {},
      );
      setFase({ nome: "resultado", execucao: r.execucao, avisos: r.avisos });
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  const botaoMicrofone = (rotulo: string, aoClicar: () => void) => (
    <button
      type="button"
      className={`${s.microfone} glass-tinted`}
      onClick={aoClicar}
      aria-label={rotulo}
    >
      <Icone nome="microfone" tamanho={26} />
    </button>
  );

  // ---------------------------------------------------------------- Resultado

  if (fase.nome === "resultado") {
    const e = fase.execucao;
    const podeDesfazer = e.acoes.some((a) => a.status === "feita" || a.status === "proposta");
    const feitas = e.acoes.some((a) => a.status === "feita" || a.status === "desfeita");
    // Com "mostrar o que fiz" desligado só ficam as propostas: elas esperam uma decisão.
    const visiveis = e.acoes.filter((a) => mostrarFeito || a.status === "proposta");
    // Recusado: o pedido não virou ação (fora do escopo, ou erro sem nada feito); não há o que ver na agenda.
    const recusado = e.tipo === "fora_do_escopo" || (e.tipo === "erro" && !e.acoes.length);
    const daMeta = e.acoes.some((a) => tileDaAcao(a).meta);
    const todasDaMeta = daMeta && e.acoes.every((a) => tileDaAcao(a).meta);
    return (
      <Folha>
        <main className={s.conteudo}>
          {e.tipo === "fora_do_escopo" ? (
            <>
              <VocePediu texto={e.texto} />
              <h1 className={s.status}>Isso eu não faço.</h1>
              <p className={s.texto}>{MENSAGEM_FORA_DO_ESCOPO}</p>
              <h2 className={`tx-secao ${s.rotulo}`}>Experimente</h2>
              <Sugestoes aoEscolher={enviar} />
            </>
          ) : e.tipo === "consulta" && e.respostaDoPlano ? (
            <>
              <VocePediu texto={e.texto} />
              <h1 className={s.status}>Plano de estudos</h1>
              {e.respostaDoPlano.map((r) => (
                <p key={r} className={s.nota}>
                  {r}
                </p>
              ))}
            </>
          ) : e.tipo === "consulta" && e.consulta ? (
            <>
              <VocePediu texto={e.texto} />
              <h1 className={s.status}>{e.consulta.titulo}</h1>
              {e.consulta.itens.length ? (
                <ul className={s.lista}>
                  {e.consulta.itens.map((i) => (
                    <li key={i.chave} className={s.itemConsulta} data-feito={i.feito || undefined}>
                      <span
                        className={s.ponto}
                        style={{
                          background: i.areaId ? AREA_POR_ID[i.areaId].cor : "var(--faint)",
                        }}
                      />
                      <span className={s.itemTexto}>
                        <strong>{i.titulo}</strong>
                        <span className={s.mono}>{i.quando}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={s.texto}>Nada na agenda nesse período.</p>
              )}
            </>
          ) : (
            <>
              <VocePediu texto={e.texto} />
              <h1 className={s.status}>
                {feitas && (
                  <span className={s.ok}>
                    <Icone nome="check" tamanho={14} strokeWidth={3} />
                  </span>
                )}
                {e.tipo === "erro" && !e.acoes.length && !e.falhas.length
                  ? "Não entendi o pedido."
                  : tituloDoResultado(e)}
              </h1>
              {e.ignorouParte && <p className={s.nota}>{MENSAGEM_PARTE_IGNORADA}</p>}
              {e.respostaDoPlano?.map((r) => (
                <p key={r} className={s.nota}>
                  {r}
                </p>
              ))}
              {fase.avisos.map((a) => (
                <p key={a} className={s.nota} role="status">
                  {a}
                </p>
              ))}
              {visiveis.length > 0 && (
                <section className={s.feito} aria-label="O que eu fiz">
                  <h2 className={s.rotuloSecao}>O que eu fiz</h2>
                  {visiveis.map((a) => (
                    <CartaoAcao key={a.id} acao={a} ocupado={ocupado} aoAgir={agir} />
                  ))}
                </section>
              )}
              {e.acoes.map((a) => (
                <Conflitos key={a.id} acao={a} ocupado={ocupado} aoAgir={agir} />
              ))}
              {!e.acoes.length && e.falhas.length > 0 && (
                <ul className={s.falhas}>
                  {[...new Set(e.falhas)].map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              )}
              {e.tipo === "erro" && !e.acoes.length && !e.falhas.length && (
                <p className={s.texto}>Tente dizer de outro jeito, com o dia e o horário.</p>
              )}
            </>
          )}
          {aviso && (
            <p className={s.erro} role="alert">
              {aviso}
            </p>
          )}
        </main>
        <div className={s.botoes}>
          {e.tipo === "acoes" && podeDesfazer && (
            <button
              type="button"
              className={s.secundario}
              disabled={ocupado}
              onClick={desfazerTudo}
            >
              Desfazer tudo
            </button>
          )}
          {daMeta && (
            <Link href="/meta" className={`${s.primario} glass-tinted`} data-destaque="verde">
              Ver na Meta
            </Link>
          )}
          {!todasDaMeta && !recusado && (
            <Link href="/agenda" className={`${s.primario} glass-tinted`}>
              Ver na agenda
            </Link>
          )}
        </div>
        <Controle legenda={ESCOPO}>
          {botaoMicrofone("Falar de novo", () => {
            window.history.replaceState(null, "", "/voz");
            falar();
          })}
        </Controle>
      </Folha>
    );
  }

  // ---------------------------------------------------------------- Pronto, ouvindo, digitando, pensando

  return (
    <Folha>
      <main className={s.conteudo}>
        {fase.nome === "pronto" && (
          <>
            <h1 className={s.fala}>O que você quer fazer?</h1>
            <p className={s.texto}>
              Fale do seu jeito. Antes de você sair, eu mostro tudo o que mudei.
            </p>
            <Sugestoes aoEscolher={enviar} />
            {aviso && <p className={s.nota}>{aviso}</p>}
          </>
        )}

        {fase.nome === "ouvindo" && (
          <>
            <p className={`tx-secao ${s.rotulo}`} role="status">
              Ouvindo
            </p>
            <p className={s.fala} aria-live="polite">
              {escuta.final}
              <span className={s.provisorio}>{escuta.provisorio}</span>
              {!escuta.final && !escuta.provisorio && (
                <span className={s.provisorio}>Pode falar…</span>
              )}
            </p>
          </>
        )}

        {fase.nome === "digitando" && (
          <form
            className={s.formTexto}
            onSubmit={(ev) => {
              ev.preventDefault();
              void enviar(rascunho);
            }}
          >
            <h1 className={s.fala}>O que você quer fazer?</h1>
            {aviso && <p className={s.nota}>{aviso}</p>}
            <label htmlFor="pedido" className={`tx-secao ${s.rotulo}`}>
              {comVoz ? "Digite o pedido" : "Toque no microfone do teclado para ditar, ou digite"}
            </label>
            <textarea
              id="pedido"
              ref={campo}
              className={s.campoTexto}
              rows={4}
              maxLength={LIMITE_TEXTO_PEDIDO}
              value={rascunho}
              onChange={(ev) => setRascunho(ev.target.value)}
              placeholder="Ex.: muda a academia de hoje para as duas da tarde"
              enterKeyHint="send"
              onKeyDown={(ev) => {
                if (ev.key === "Enter" && !ev.shiftKey) {
                  ev.preventDefault();
                  void enviar(rascunho);
                }
              }}
            />
            <button
              type="submit"
              className={`${s.primario} glass-tinted`}
              disabled={!rascunho.trim()}
            >
              Enviar
            </button>
            <Sugestoes aoEscolher={enviar} />
          </form>
        )}

        {fase.nome === "pensando" && (
          <>
            <p className={`tx-secao ${s.rotulo}`} role="status">
              <span className={s.pulso} aria-hidden /> Organizando
            </p>
            <p className={s.fala}>{fase.texto}</p>
          </>
        )}

        {fase.nome === "erro" && (
          <>
            <VocePediu texto={fase.texto} />
            <h1 className={s.status}>Não deu certo.</h1>
            <p className={s.erro} role="alert">
              {fase.mensagem}
            </p>
            <button
              type="button"
              className={`${s.primario} glass-tinted`}
              onClick={() => enviar(fase.texto)}
            >
              Tentar de novo
            </button>
          </>
        )}
      </main>

      {(fase.nome === "pronto" || fase.nome === "ouvindo") && (
        <Controle onda={fase.nome === "ouvindo"} legenda={ESCOPO}>
          {fase.nome === "ouvindo" ? (
            <button
              type="button"
              className={`${s.microfone} glass-tinted`}
              onClick={escuta.parar}
              aria-label="Toque para terminar"
            >
              <span className={s.parar} aria-hidden />
            </button>
          ) : (
            botaoMicrofone("Toque para falar", falar)
          )}
        </Controle>
      )}
      {(fase.nome === "pronto" || fase.nome === "erro") && (
        <button
          type="button"
          className={s.link}
          onClick={() => {
            escuta.cancelar();
            setFase({ nome: "digitando" });
          }}
        >
          Digitar em vez de falar
        </button>
      )}
    </Folha>
  );
}
