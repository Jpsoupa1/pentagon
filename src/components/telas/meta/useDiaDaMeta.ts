"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { enviar } from "@/lib/cliente/api";
import {
  acaoInversa,
  corpoDoDia,
  reduzirDia,
  type AcaoDoDia,
  type EstadoDoDia,
} from "@/lib/meta/estado-do-dia";
import type { DiaApi } from "@/lib/meta-api";

/**
 * O dia da Meta na tela, com atualização otimista: a ação muda a tela na hora e vai à API. Se a API
 * recusar (ou não houver conexão), a tela volta ao que valia antes e `erro` diz o que aconteceu.
 *
 * Os pedidos saem um de cada vez, na ordem dos toques: dois "+ 250 ml" seguidos chegam ao servidor
 * como dois acréscimos e nunca se cruzam. Nada vai para a fila offline: soma de água não pode ser
 * reenviada depois sem risco de contar duas vezes (só as séries do treino usam a fila).
 */
export function useDiaDaMeta(data: string, inicial: EstadoDoDia) {
  const [estado, despachar] = useReducer(reduzirDia, inicial);
  const [erro, setErro] = useState<string | null>(null);
  const atual = useRef(estado);
  const cadeia = useRef<Promise<unknown>>(Promise.resolve());
  const naFila = useRef(0);

  useEffect(() => {
    atual.current = estado;
  }, [estado]);

  /** Aplica a ação, confirma com a API e devolve se deu certo. */
  const executar = useCallback(
    (acao: Exclude<AcaoDoDia, { tipo: "restaurar" | "servidor" }>): Promise<boolean> => {
      const desfazer = acaoInversa(atual.current, acao);
      setErro(null);
      despachar(acao);
      naFila.current += 1;

      const envio = cadeia.current.then(async () => {
        const r =
          acao.tipo === "refeicao"
            ? await enviar(
                "PUT",
                `/api/meta/refeicoes/${acao.id}/log`,
                { data, feito: acao.feito },
                { semFila: true },
              )
            : await enviar<DiaApi>("PUT", "/api/meta/dia", corpoDoDia(data, acao), {
                semFila: true,
              });
        naFila.current -= 1;
        if (!r.ok) {
          despachar(desfazer);
          setErro(r.erro);
          return false;
        }
        // Com mais toques esperando, a resposta já está velha: a última dá o total certo.
        if (acao.tipo !== "refeicao" && naFila.current === 0 && r.dados) {
          despachar({ tipo: "servidor", dia: r.dados as DiaApi });
        }
        return true;
      });
      cadeia.current = envio;
      return envio;
    },
    [data],
  );

  return { estado, executar, erro, limparErro: () => setErro(null) };
}
