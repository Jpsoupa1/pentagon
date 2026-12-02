"use client";

import { useState, type CSSProperties } from "react";
import { enviar } from "@/lib/cliente/api";
import type { Destaque, Tema } from "@/lib/aparencia";
import { Icone } from "../shell/icones";
import { Cartao } from "../ui/Cartao";
import { ControleSegmentado } from "../ui/ControleSegmentado";
import { Interruptor } from "../ui/Interruptor";
import s from "./Preferencias.module.css";

export type PreferenciasIniciais = {
  tema: Tema;
  movimentoFundo: boolean;
  corDestaque: Destaque;
  notifMeta: boolean;
  notifProvas3d: boolean;
  silencioAula: boolean;
  assistenteAtalho: boolean;
  assistenteMostrarFeito: boolean;
};

const TEMAS: { valor: Tema; rotulo: string }[] = [
  { valor: "claro", rotulo: "Claro" },
  { valor: "escuro", rotulo: "Escuro" },
  { valor: "auto", rotulo: "Automático" },
];

const CORES: { valor: Destaque; rotulo: string; amostra: string }[] = [
  { valor: "azul", rotulo: "Azul", amostra: "var(--aulas)" },
  { valor: "verde", rotulo: "Verde", amostra: "var(--meta)" },
  { valor: "roxo", rotulo: "Roxo", amostra: "var(--estudos)" },
  { valor: "laranja", rotulo: "Laranja", amostra: "var(--lembretes)" },
];

/** O <html> troca na hora, sem recarregar: o CSS lê esses três atributos. */
function aplicarNoHtml(p: Pick<PreferenciasIniciais, "tema" | "movimentoFundo" | "corDestaque">) {
  const html = document.documentElement;
  html.dataset.tema = p.tema;
  html.dataset.destaque = p.corDestaque;
  html.dataset.movimento = p.movimentoFundo ? "on" : "off";
}

type Chave = keyof PreferenciasIniciais;

/**
 * Aparência, notificações e assistente. Cada mudança grava na hora pela API de ajustes
 * (PATCH /api/ajustes) e, se falhar, volta ao valor anterior.
 * "Provas 3 dias antes" e "Silêncio durante a aula" só guardam a preferência: o agendador a lê depois.
 */
export function Preferencias({ inicial }: { inicial: PreferenciasIniciais }) {
  const [valores, setValores] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);

  async function mudar<K extends Chave>(chave: K, valor: PreferenciasIniciais[K]) {
    const anterior = valores;
    const novo = { ...valores, [chave]: valor };
    setValores(novo);
    setErro(null);
    aplicarNoHtml(novo);
    const r = await enviar("PATCH", "/api/ajustes", { [chave]: valor });
    if (!r.ok) {
      setValores(anterior);
      aplicarNoHtml(anterior);
      setErro(Object.values(r.campos ?? {})[0]?.[0] ?? r.erro);
    }
  }

  const linha = (
    chave: Exclude<Chave, "tema" | "corDestaque">,
    rotulo: string,
    icone: Parameters<typeof Icone>[0]["nome"],
    cor: string,
  ) => (
    <div className={s.linha}>
      <span className={s.icone} style={{ "--cor": cor } as CSSProperties} aria-hidden>
        <Icone nome={icone} tamanho={18} />
      </span>
      <span className={s.rotulo} id={`pref-${chave}`}>
        {rotulo}
      </span>
      <Interruptor
        ligado={valores[chave]}
        aoMudar={(v) => mudar(chave, v)}
        aria-labelledby={`pref-${chave}`}
      />
    </div>
  );

  return (
    <div className={s.pilha}>
      <section className={s.grupo} aria-labelledby="pref-aparencia">
        <h2 className={s.titulo} id="pref-aparencia">
          Aparência
        </h2>
        <div className={s.segmentado}>
          <ControleSegmentado
            rotulo="Tema"
            valor={valores.tema}
            aoMudar={(t) => mudar("tema", t)}
            opcoes={TEMAS}
          />
        </div>
        <Cartao className={s.linhas}>
          {linha("movimentoFundo", "Movimento do fundo", "timer", "var(--estudos-forte)")}
          <div className={s.linha}>
            <span className={s.icone} aria-hidden>
              <Icone nome="agenda" tamanho={18} />
            </span>
            <span className={s.rotulo} id="pref-cor">
              Cor de destaque
            </span>
            <div className={s.cores} role="radiogroup" aria-labelledby="pref-cor">
              {CORES.map((c) => (
                <button
                  key={c.valor}
                  type="button"
                  role="radio"
                  aria-checked={valores.corDestaque === c.valor}
                  aria-label={c.rotulo}
                  className={s.cor}
                  style={{ "--amostra": c.amostra } as CSSProperties}
                  onClick={() => mudar("corDestaque", c.valor)}
                >
                  <i />
                </button>
              ))}
            </div>
          </div>
        </Cartao>
      </section>

      <section className={s.grupo} aria-labelledby="pref-notificacoes">
        <h2 className={s.titulo} id="pref-notificacoes">
          Notificações
        </h2>
        <Cartao className={s.linhas}>
          {linha("notifMeta", "Refeições e treino", "lembretes", "var(--lembretes)")}
          {linha("notifProvas3d", "Provas 3 dias antes", "provas", "var(--provas)")}
          {linha("silencioAula", "Silêncio durante a aula", "aulas", "var(--faint)")}
        </Cartao>
      </section>

      <section className={s.grupo} aria-labelledby="pref-assistente">
        <h2 className={s.titulo} id="pref-assistente">
          Assistente
        </h2>
        <Cartao className={s.linhas}>
          {linha("assistenteAtalho", "Atalho na tela bloqueada", "microfone", "var(--aulas)")}
          {linha("assistenteMostrarFeito", "Mostrar o que foi feito", "check", "var(--meta)")}
        </Cartao>
      </section>
      {erro && (
        <p className={`${s.estado} ${s.erro}`} role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}
