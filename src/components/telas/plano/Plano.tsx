"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Botao } from "@/components/ui/Botao";
import { Linha, ListaAgrupada } from "@/components/ui/Lista";
import { CabecalhoPagina } from "@/components/ui/Pagina";
import { enviar } from "@/lib/cliente/api";
import { formatarHoras, slugsTrilha } from "@/lib/plano";
import {
  lerEstado,
  rotuloDe,
  type GrupoDeChecks,
  type PlanoIniciado,
  type RespostaDeConclusao,
  type RespostaDeTentativa,
  type RespostaDoPlano,
  type Retorno,
} from "./comum";
import { FolhaConclusao } from "./FolhaConclusao";
import s from "./Plano.module.css";
import { Recrutamento } from "./Recrutamento";
import { SecaoTrilha } from "./SecaoTrilha";

/**
 * O plano AI Engineer: três trilhas, recrutamento e a folha de conclusão. A tela só mostra o
 * estado e chama as rotas; o estado devolvido em cada escrita substitui o da tela, sem
 * atualização otimista, e uma recusa do servidor vira mensagem.
 */
export function Plano({
  inicial,
  children,
}: {
  inicial: PlanoIniciado;
  /** O que a página acrescenta depois das trilhas (o caderno de erros, que vem do servidor). */
  children?: ReactNode;
}) {
  const [plano, setPlano] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ titulo: string; linhas: string[] } | null>(null);
  /** Código do item aberto na folha de conclusão. */
  const [aberto, setAberto] = useState<string | null>(null);
  const itemAberto =
    plano.trilhas.flatMap((t) => (t.atual ? [t.atual] : [])).find((a) => a.codigo === aberto) ??
    null;

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  /** Uma escrita por vez: o clique repetido não chega ao servidor. */
  const emCurso = useRef(false);

  /**
   * Escreve e troca o estado da tela pelo que voltou. Numa recusa, relê o estado do servidor.
   * Só o checklist (idempotente) pode ir para a fila offline; o resto (concluir, desfazer, nota,
   * contador) reenviado depois repetiria o efeito, então sem conexão vira recusa.
   */
  async function chamar<T extends RespostaDoPlano>(
    metodo: "POST" | "PUT",
    url: string,
    corpo?: unknown,
    { fila = false } = {},
  ): Promise<Retorno<T>> {
    if (emCurso.current) return { ok: false, erro: "Aguarde a ação anterior terminar." };
    emCurso.current = true;
    setOcupado(true);
    const r = await enviar<T>(metodo, url, corpo, { semFila: !fila });
    let retorno: Retorno<T>;
    if (!r.ok) {
      retorno = { ok: false, erro: r.erro };
      // Uma nota recusada fica gravada como tentativa: a tela relê para mostrá-la.
      const atual = await lerEstado();
      if (atual) setPlano(atual);
    } else if (r.enfileirado) {
      retorno = { ok: false, erro: "Sem conexão. A alteração vai quando a internet voltar." };
    } else {
      retorno = { ok: true, dados: r.dados };
      if (r.dados.plano?.iniciado) setPlano(r.dados.plano);
    }
    emCurso.current = false;
    setOcupado(false);
    return retorno;
  }

  async function marcar(
    grupo: GrupoDeChecks | "recrutamento",
    codigo: string,
    indice: number,
    feito: boolean,
  ) {
    const corpo =
      grupo === "recrutamento" ? { grupo, indice, feito } : { grupo, codigo, indice, feito };
    const r = await chamar("PUT", "/api/plano/checks", corpo, { fila: true });
    if (!r.ok) setAviso(r.erro);
  }

  async function somar(chave: string) {
    const r = await chamar("POST", `/api/plano/contadores/${chave}`);
    if (!r.ok) setAviso(r.erro);
  }

  async function desfazer(codigo: string) {
    const item = plano.trilhas.flatMap((t) => t.concluidos).find((c) => c.codigo === codigo);
    const r = await chamar("POST", `/api/plano/itens/${codigo}/desfazer`);
    if (!r.ok) return setAviso(r.erro);
    setResultado({ titulo: `Conclusão desfeita: ${item ? rotuloDe(item) : codigo}`, linhas: [] });
  }

  async function concluir(corpo: { nota?: number; aprovado?: boolean }) {
    const item = itemAberto!;
    const r = await chamar<RespostaDeConclusao>(
      "POST",
      `/api/plano/itens/${item.codigo}/concluir`,
      corpo,
    );
    if (r.ok) {
      setResultado({ titulo: `Concluído: ${rotuloDe(item)}`, linhas: r.dados.liberacao });
      setAberto(null);
    }
    return r;
  }

  const registrar = (nota: number) =>
    chamar<RespostaDeTentativa>("POST", `/api/plano/itens/${aberto}/tentativas`, { nota });

  const trilhas = [...plano.trilhas].sort(
    (a, b) => slugsTrilha.indexOf(a.slug) - slugsTrilha.indexOf(b.slug),
  );

  return (
    <div className={s.plano}>
      <CabecalhoPagina
        titulo="Plano"
        sobre="AI Engineer"
        acoes={
          <p className={s.meta}>Faltam {formatarHoras(plano.horasRestantes)} no plano todo.</p>
        }
      />

      {resultado && (
        <div role="status" className={s.resultado}>
          <div>
            <p>
              <strong>{resultado.titulo}</strong>
            </p>
            {resultado.linhas.map((linha) => (
              <p key={linha}>{linha}</p>
            ))}
          </div>
          <Botao variante="fantasma" pequeno onClick={() => setResultado(null)}>
            Entendi
          </Botao>
        </div>
      )}

      <div className={s.trilhas}>
        {trilhas.map((trilha) => (
          <SecaoTrilha
            key={trilha.slug}
            trilha={trilha}
            plano={plano}
            ocupado={ocupado}
            acoes={{
              aoMarcar: marcar,
              aoConcluir: (codigo) => {
                setResultado(null);
                setAberto(codigo);
              },
              aoDesfazer: desfazer,
            }}
          />
        ))}
        {plano.recrutamento && (
          <Recrutamento
            recrutamento={plano.recrutamento}
            ocupado={ocupado}
            aoMarcar={(indice, feito) => marcar("recrutamento", "", indice, feito)}
            aoSomar={somar}
          />
        )}
      </div>

      <ListaAgrupada>
        <Linha titulo="Trilhas arquivadas" href="/plano/arquivadas" chevron />
      </ListaAgrupada>

      {children}

      <FolhaConclusao
        item={itemAberto}
        aoFechar={() => setAberto(null)}
        aoConcluir={concluir}
        aoRegistrar={registrar}
      />

      <div className={s.aviso} role="alert" aria-live="assertive">
        {aviso && (
          <p>
            {aviso}
            <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso">
              ×
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
