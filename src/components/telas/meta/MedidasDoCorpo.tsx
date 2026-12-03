"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviar } from "@/lib/cliente/api";
import { lerDecimal, MEDIDA_MAX_CM, MEDIDA_MIN_CM, medidaDentroDaFaixa } from "@/lib/meta/entrada";
import { formatarData, formatarKg } from "@/lib/meta/formato";
import { PARTES_DO_CORPO, resumoDasMedidas, textoDaDiferenca } from "@/lib/meta/medidas";
import type { MedidaApi } from "@/lib/meta-api";
import { Botao } from "../../ui/Botao";
import { Campo } from "../../ui/Campo";
import { CabecalhoSecao, Celula, Linha, ListaAgrupada, RodapeSecao } from "../../ui/Lista";
import s from "./Progresso.module.css";

/**
 * Medidas (opcional): última medida de cada parte com a diferença para a anterior, formulário para
 * registrar e histórico. Uma linha por dia: medir de novo no mesmo dia completa o que faltava.
 */
export function MedidasDoCorpo({ medidas, hoje }: { medidas: MedidaApi[]; hoje: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const resumo = resumoDasMedidas(medidas);
  const historico = [...medidas].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 10);

  async function salvar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus(null);
    const formulario = e.currentTarget;
    const form = new FormData(formulario);
    const corpo: Record<string, unknown> = { data: hoje };
    let algum = false;
    for (const { chave, rotulo } of PARTES_DO_CORPO) {
      const leitura = lerDecimal(String(form.get(chave) ?? ""));
      if (leitura.tipo === "vazio") continue;
      if (leitura.tipo === "invalido" || !medidaDentroDaFaixa(leitura.valor)) {
        setErro(`${rotulo}: use de ${MEDIDA_MIN_CM} a ${MEDIDA_MAX_CM} cm, como 35,5.`);
        return;
      }
      corpo[chave] = leitura.valor;
      algum = true;
    }
    if (!algum) {
      setErro("Informe ao menos uma medida.");
      return;
    }
    setErro(null);
    setOcupado(true);
    const r = await enviar("POST", "/api/meta/medidas", corpo, { semFila: true });
    setOcupado(false);
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    formulario.reset();
    setStatus("Medidas salvas.");
    router.refresh();
  }

  return (
    <section aria-label="Medidas">
      <CabecalhoSecao titulo="Medidas" />
      <ListaAgrupada aria-label="Última medida de cada parte do corpo">
        {resumo.map((r) => (
          <Linha
            key={r.chave}
            titulo={r.rotulo}
            fim={
              <>
                {r.atual === null ? "sem medida" : `${formatarKg(r.atual)} cm`}
                {r.diferenca !== null && (
                  <span className={s.diferenca}>{textoDaDiferenca(r.diferenca)}</span>
                )}
              </>
            }
          />
        ))}
      </ListaAgrupada>
      <Celula className={`${s.celulaLista} ${s.apos}`}>
        <details className={s.detalhes}>
          <summary>Registrar medidas de hoje</summary>
          <form className={s.formMedidas} onSubmit={salvar} noValidate>
            {PARTES_DO_CORPO.map(({ chave, rotulo }) => (
              <div key={chave} className={s.campoGrupo}>
                <label htmlFor={`medida-${chave}`} className={s.campoRotulo}>
                  {rotulo} (cm)
                </label>
                <Campo id={`medida-${chave}`} name={chave} inputMode="decimal" placeholder="cm" />
              </div>
            ))}
            <Botao type="submit" disabled={ocupado}>
              Salvar medidas
            </Botao>
          </form>
          {erro && (
            <p role="alert" className={s.erro}>
              {erro}
            </p>
          )}
          {status && (
            <p role="status" className={s.status}>
              {status}
            </p>
          )}
        </details>
        {historico.length > 0 && (
          <details className={s.detalhes}>
            <summary>Histórico de medidas</summary>
            <ul className={s.lista}>
              {historico.map((m) => (
                <li key={m.id} className={s.itemLista}>
                  <span>{formatarData(m.data, true)}</span>
                  <span className={s.medidaValor}>
                    {PARTES_DO_CORPO.filter(({ chave }) => m[chave] !== null)
                      .map(({ rotulo, chave }) => `${rotulo} ${formatarKg(m[chave] as number)}`)
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Celula>
      <RodapeSecao>
        Medir é opcional. Meça de novo no mesmo dia para completar o que faltou.
      </RodapeSecao>
    </section>
  );
}
