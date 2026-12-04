"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { enviar } from "@/lib/cliente/api";
import { AREAS } from "@/lib/areas";
import type { AreaId } from "@/lib/dominio";
import { dataCurta, DIAS_CURTOS, diaDaSemana } from "@/lib/tempo";
import f from "../shell/Form.module.css";
import { Botao } from "../ui/Botao";
import { Campo } from "../ui/Campo";
import { Linha, ListaAgrupada } from "../ui/Lista";
import aj from "./ajustes/Ajustes.module.css";
import { BotaoApagar } from "./Acoes";

type Feriado = { id: string; data: string; nome: string; areasCanceladas: AreaId[] };

/** Feriados cancelam as ocorrências das áreas marcadas naquele dia (padrão: aulas e estágio). */
export function Feriados({ feriados, anos }: { feriados: Feriado[]; anos: number[] }) {
  const router = useRouter();
  const [areas, setAreas] = useState<AreaId[]>(["aulas", "estagio"]);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function adicionar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    setOcupado(true);
    const r = await enviar("POST", "/api/feriados", {
      data: String(d.get("data")),
      nome: String(d.get("nome")),
      areasCanceladas: areas,
    });
    setOcupado(false);
    setMsg(r.ok ? "Feriado salvo." : r.erro);
    if (r.ok) {
      form.reset();
      router.refresh();
    }
  }

  async function nacionais(ano: number) {
    setOcupado(true);
    const r = await enviar<{ adicionados: number }>("POST", "/api/feriados/nacionais", { ano });
    setOcupado(false);
    setMsg(
      r.ok && r.dados
        ? `${r.dados.adicionados} feriados de ${ano} adicionados.`
        : r.ok
          ? null
          : r.erro,
    );
    router.refresh();
  }

  return (
    <div className={aj.pilha}>
      <p className={aj.nota}>
        Num feriado, as ocorrências das áreas marcadas somem daquele dia (na agenda, nos avisos e no
        calendário).
      </p>
      <div className={aj.acoes}>
        {anos.map((ano) => (
          <Botao
            key={ano}
            variante="secundario"
            pequeno
            disabled={ocupado}
            onClick={() => nacionais(ano)}
          >
            Adicionar feriados nacionais de {ano}
          </Botao>
        ))}
      </div>
      {feriados.length > 0 && (
        <ListaAgrupada>
          {feriados.map((x) => (
            <Linha
              key={x.id}
              titulo={x.nome}
              subtitulo={`${DIAS_CURTOS[diaDaSemana(x.data)]}, ${dataCurta(x.data)} ${x.data.slice(0, 4)} · cancela ${
                x.areasCanceladas.length
                  ? x.areasCanceladas.map((id) => AREAS.find((y) => y.id === id)?.curto).join(", ")
                  : "nada"
              }`}
              fim={
                <BotaoApagar url={`/api/feriados/${x.id}`} rotulo={`Apagar feriado ${x.nome}`} />
              }
            />
          ))}
        </ListaAgrupada>
      )}
      <form className={aj.form} onSubmit={adicionar}>
        <div className={aj.grade}>
          <label className={aj.campo}>
            <span className={aj.rotulo}>Data</span>
            <Campo type="date" name="data" required className={aj.entrada} />
          </label>
          <label className={aj.campo}>
            <span className={aj.rotulo}>Nome</span>
            <Campo name="nome" required maxLength={80} placeholder="Ex.: Aniversário de Brasília" />
          </label>
        </div>
        <fieldset className={aj.grupo}>
          <legend className={aj.rotulo}>Cancela neste dia</legend>
          <div className={f.chips}>
            {AREAS.map((a) => (
              <label key={a.id} className={f.chipOpcao} data-area={a.id}>
                <input
                  type="checkbox"
                  checked={areas.includes(a.id)}
                  onChange={(e) =>
                    setAreas((v) => (e.target.checked ? [...v, a.id] : v.filter((x) => x !== a.id)))
                  }
                />
                <span>
                  <span className={f.ponto} aria-hidden />
                  {a.curto}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <Botao type="submit" disabled={ocupado}>
            Salvar feriado
          </Botao>
        </div>
      </form>
      {msg && (
        <p role="status" className={aj.nota}>
          {msg}
        </p>
      )}
    </div>
  );
}

/** Quais áreas entram no calendário assinado e nos avisos. */
export function AreasNoFeed({ inicial }: { inicial: AreaId[] }) {
  const router = useRouter();
  const [areas, setAreas] = useState<AreaId[]>(inicial);
  const [msg, setMsg] = useState<string | null>(null);
  async function salvar() {
    const r = await enviar("PATCH", "/api/ajustes", { areasNoFeed: areas });
    setMsg(r.ok ? "Salvo. O calendário e os avisos já seguem essa escolha." : r.erro);
    router.refresh();
  }
  return (
    <div className={aj.pilha}>
      <fieldset className={aj.grupo}>
        <legend className={aj.rotulo}>Áreas no calendário e nos avisos</legend>
        <div className={f.chips}>
          {AREAS.map((a) => (
            <label key={a.id} className={f.chipOpcao} data-area={a.id}>
              <input
                type="checkbox"
                checked={areas.includes(a.id)}
                onChange={(e) =>
                  setAreas((v) => (e.target.checked ? [...v, a.id] : v.filter((x) => x !== a.id)))
                }
              />
              <span>
                <span className={f.ponto} aria-hidden />
                {a.curto}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <Botao variante="secundario" onClick={salvar}>
          Salvar áreas
        </Botao>
      </div>
      {msg && (
        <p role="status" className={aj.nota}>
          {msg}
        </p>
      )}
    </div>
  );
}
