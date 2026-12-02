"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviar } from "@/lib/cliente/api";
import { lerDecimal, PESO_MAX_KG, PESO_MIN_KG, pesoDentroDaFaixa } from "@/lib/meta/entrada";
import { formatarData, formatarKg } from "@/lib/meta/formato";
import type { CriarPesagemApi, PesagemApi } from "@/lib/meta-api";
import { diaDaSemana } from "@/lib/tempo";
import { Botao } from "../../ui/Botao";
import { FolhaInferior } from "../../ui/FolhaInferior";
import { Vidro } from "../../ui/Vidro";
import s from "./Progresso.module.css";

const TERCA = 2;

type Etapa =
  | { tipo: "oficial?"; kg: number; data: string }
  | { tipo: "substituir?"; kg: number; data: string; existente: PesagemApi };

/**
 * Registrar pesagem. Na terça (o dia da pesagem semanal, em jejum) ela é oficial; em outro dia a
 * pessoa responde se é oficial. Já havendo oficial na semana (409), pergunta se substitui.
 * Só a oficial entra na regra semanal de calorias.
 */
export function RegistrarPesagem({ hoje }: { hoje: string }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [data, setData] = useState(hoje);
  const [erro, setErro] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [etapa, setEtapa] = useState<Etapa | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function gravar(kg: number, dia: string, oficial: boolean, substituir = false) {
    setOcupado(true);
    setErro(null);
    const r = await enviar<CriarPesagemApi>(
      "POST",
      "/api/meta/pesagens",
      { data: dia, peso_kg: kg, oficial, ...(substituir ? { substituir: true } : {}) },
      { semFila: true },
    );
    setOcupado(false);
    if (!r.ok) {
      if (r.status === 409 && r.motivo === "oficial_na_semana") {
        setEtapa({ tipo: "substituir?", kg, data: dia, existente: r.detalhes as PesagemApi });
        return;
      }
      setEtapa(null);
      setErro(r.erro);
      return;
    }
    setEtapa(null);
    setTexto("");
    setStatus(
      `Pesagem de ${formatarKg(kg)} kg em ${formatarData(dia, true)} salva${oficial ? " como oficial" : ""}.`,
    );
    router.refresh();
  }

  /** Fecha só a folha do tipo dado: o `close` do <dialog> chega depois que a outra folha já abriu. */
  function fechar(tipo: Etapa["tipo"]) {
    setEtapa((atual) => (atual?.tipo === tipo ? null : atual));
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    const leitura = lerDecimal(texto);
    if (leitura.tipo !== "valor" || !pesoDentroDaFaixa(leitura.valor)) {
      setErro(`Use um peso de ${PESO_MIN_KG} a ${PESO_MAX_KG} kg, como 64,5.`);
      return;
    }
    if (!data) {
      setErro("Escolha a data da pesagem.");
      return;
    }
    setErro(null);
    if (diaDaSemana(data) === TERCA) void gravar(leitura.valor, data, true);
    else setEtapa({ tipo: "oficial?", kg: leitura.valor, data });
  }

  return (
    <Vidro as="section" className={s.cartao} aria-labelledby="registrar-pesagem">
      <h2 id="registrar-pesagem" className={s.titulo}>
        Registrar pesagem
      </h2>
      <form className={s.formPesagem} onSubmit={salvar} noValidate>
        <div className={s.linhaForm}>
          <div className={s.campoGrupo}>
            <label htmlFor="pesagem-kg" className={s.campoRotulo}>
              Peso em kg
            </label>
            <input
              id="pesagem-kg"
              className={s.campo}
              inputMode="decimal"
              placeholder="00,0 kg"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              aria-invalid={erro !== null}
            />
          </div>
          <div className={s.campoGrupo}>
            <label htmlFor="pesagem-data" className={s.campoRotulo}>
              Data
            </label>
            <input
              id="pesagem-data"
              type="date"
              className={s.campo}
              value={data}
              max={hoje}
              onChange={(e) => setData(e.target.value)}
            />
          </div>
          <Botao type="submit" disabled={ocupado}>
            Salvar
          </Botao>
        </div>
        <p className={s.apoio}>
          A pesagem oficial é na terça, em jejum. Em outro dia, o app pergunta se ela vale como
          oficial.
        </p>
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
      </form>

      <FolhaInferior
        aberta={etapa?.tipo === "oficial?"}
        aoFechar={() => fechar("oficial?")}
        titulo="Esta pesagem é oficial?"
      >
        {etapa?.tipo === "oficial?" && (
          <div className={s.confirma}>
            <p>
              {formatarKg(etapa.kg)} kg em {formatarData(etapa.data, true)} não cai numa terça. Só a
              pesagem oficial conta para o ajuste de calorias.
            </p>
            <div className={s.confirmaAcoes}>
              <Botao disabled={ocupado} onClick={() => gravar(etapa.kg, etapa.data, true)}>
                Sim, é oficial
              </Botao>
              <Botao
                variante="secundario"
                disabled={ocupado}
                onClick={() => gravar(etapa.kg, etapa.data, false)}
              >
                Não, só registrar
              </Botao>
            </div>
          </div>
        )}
      </FolhaInferior>

      <FolhaInferior
        aberta={etapa?.tipo === "substituir?"}
        aoFechar={() => fechar("substituir?")}
        titulo="Substituir a pesagem da semana?"
      >
        {etapa?.tipo === "substituir?" && (
          <div className={s.confirma}>
            <p>
              Já existe uma pesagem oficial nesta semana
              {etapa.existente
                ? `: ${formatarKg(etapa.existente.peso_kg)} kg em ${formatarData(etapa.existente.data, true)}`
                : ""}
              . Substituir por {formatarKg(etapa.kg)} kg?
            </p>
            <div className={s.confirmaAcoes}>
              <Botao disabled={ocupado} onClick={() => gravar(etapa.kg, etapa.data, true, true)}>
                Substituir
              </Botao>
              <Botao variante="secundario" onClick={() => setEtapa(null)}>
                Manter a atual
              </Botao>
            </div>
          </div>
        )}
      </FolhaInferior>
    </Vidro>
  );
}
