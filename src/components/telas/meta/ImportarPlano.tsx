"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { enviar } from "@/lib/cliente/api";
import { Botao } from "../../ui/Botao";
import a from "../ajustes/Ajustes.module.css";
import ui from "../../ui/ui.module.css";
import s from "./ImportarPlano.module.css";

/** Mesmo limite do servidor (`LIMITES_DO_PLANO.tamanhoDoArquivo`): o arquivo grande demais nem sobe. */
const TAMANHO_MAXIMO = 200_000;

type Problema = { campo: string; motivo: string };

/** Os problemas que o servidor devolve em `detalhes`; qualquer outro formato vira lista vazia. */
function problemasDe(detalhes: unknown): Problema[] {
  if (!Array.isArray(detalhes)) return [];
  return detalhes.filter(
    (d): d is Problema => typeof d?.campo === "string" && typeof d?.motivo === "string",
  );
}

/**
 * Importa o plano da Meta (perfil, refeições e treinos) de um JSON colado ou de um arquivo.
 * `modo="primeiro"` é o estado vazio da Meta; `modo="trocar"` é o cartão dos Ajustes, para quem já
 * tem plano. Com plano o servidor responde 409 e a tela pede a confirmação antes de substituir.
 * O conteúdo do plano fica só neste estado: não vai para o log, o armazenamento nem a fila offline.
 */
export function ImportarPlano({ modo }: { modo: "primeiro" | "trocar" }) {
  const router = useRouter();
  const idCampo = useId();
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [problemas, setProblemas] = useState<Problema[]>([]);
  const [confirmando, setConfirmando] = useState(false);
  const [feito, setFeito] = useState(false);
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);

  function limpar() {
    setErro(null);
    setProblemas([]);
    setConfirmando(false);
    setFeito(false);
  }

  async function importar(substituir: boolean) {
    limpar();
    let plano: unknown;
    try {
      plano = JSON.parse(texto);
    } catch {
      setErro("O texto não é um JSON válido. Confira se copiou o arquivo inteiro.");
      return;
    }
    if (typeof plano !== "object" || plano === null || Array.isArray(plano)) {
      setErro("O plano precisa ser um objeto JSON, com versao, perfil, refeicoes e treinos.");
      return;
    }
    setEnviando(true);
    // Nada de fila offline: uma importação reenviada depois, sem a pessoa ver, seria uma surpresa.
    const r = await enviar<{ substituiu: boolean }>(
      "POST",
      "/api/meta/plano",
      substituir ? { ...plano, substituir: true } : plano,
      { semFila: true },
    );
    setEnviando(false);
    if (r.ok) {
      setTexto("");
      setFeito(true);
      router.refresh();
      return;
    }
    if (r.status === 409 && r.motivo === "plano_existente") {
      setConfirmando(true);
      return;
    }
    setErro(r.erro);
    setProblemas(problemasDe(r.detalhes));
  }

  async function lerArquivo(arquivo: File | undefined) {
    if (!arquivo) return;
    limpar();
    setNomeArquivo(null);
    if (arquivo.size > TAMANHO_MAXIMO) {
      setErro("O arquivo é grande demais para ser um plano da Meta.");
      return;
    }
    setTexto(await arquivo.text());
    setNomeArquivo(arquivo.name);
  }

  return (
    <div className={a.form}>
      {modo === "trocar" && (
        <p className={s.apoio}>
          Troca o perfil, as refeições e os treinos pelo arquivo. Registros de refeições, treinos e
          séries, pesagens, medidas e ajustes continuam. Exercícios com histórico que saírem do
          plano ficam guardados, só não aparecem mais na ficha.
        </p>
      )}
      <label className={a.campo} htmlFor={idCampo}>
        <span className={a.rotulo}>Plano em JSON</span>
        <textarea
          id={idCampo}
          className={`${ui.campoTexto} ${s.json}`}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setNomeArquivo(null);
            limpar();
          }}
          placeholder='{ "versao": 1, "perfil": { ... }, "horario_treino": { ... }, "refeicoes": [ ... ], "treinos": [ ... ] }'
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
        />
      </label>
      <div className={`${a.campo} ${s.arquivo}`}>
        <span className={a.rotulo}>Ou escolha um arquivo .json</span>
        {/* O input nativo fica escondido (mas focável); o botão do app é o rótulo dele. */}
        <label className={s.escolher}>
          <input
            type="file"
            accept="application/json,.json"
            className={s.entradaArquivo}
            onChange={async (e) => {
              await lerArquivo(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <span className={`${ui.botao} ${ui.secundario} ${s.botaoArquivo}`}>Escolher arquivo</span>
          <span className={s.nomeArquivo}>{nomeArquivo ?? "Nenhum arquivo"}</span>
        </label>
      </div>

      <div aria-live="polite" className={s.mensagens}>
        {erro && (
          <p role="alert" className={a.erro}>
            {erro}
          </p>
        )}
        {problemas.length > 0 && (
          <>
            <ul className={s.problemas}>
              {problemas.map((p) => (
                <li key={`${p.campo}|${p.motivo}`}>
                  <code>{p.campo}</code> {p.motivo}
                </li>
              ))}
            </ul>
            <p className={s.apoio}>Os números entre colchetes contam a partir de 1.</p>
          </>
        )}
        {feito && <p className={s.sucesso}>Plano importado.</p>}
      </div>

      {confirmando ? (
        <div className={s.confirmar} role="alertdialog" aria-label="Substituir o plano">
          <p>
            Você já tem um plano. Substituir troca o perfil, as refeições e os treinos pelos deste
            arquivo. Registros, pesagens, medidas e ajustes continuam.
          </p>
          <div className={s.acoes}>
            <Botao disabled={enviando} onClick={() => importar(true)}>
              {enviando ? "Substituindo..." : "Substituir plano"}
            </Botao>
            <Botao variante="fantasma" disabled={enviando} onClick={() => setConfirmando(false)}>
              Cancelar
            </Botao>
          </div>
        </div>
      ) : (
        <div>
          <Botao disabled={!texto.trim() || enviando} onClick={() => importar(false)}>
            {enviando ? "Importando..." : "Importar plano"}
          </Botao>
        </div>
      )}
    </div>
  );
}
