"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { enviar } from "@/lib/cliente/api";
import { Botao } from "../ui/Botao";
import { Campo } from "../ui/Campo";
import a from "./ajustes/Ajustes.module.css";

export function FormAjustes({
  inicial,
}: {
  inicial: {
    avisoMin: number;
    periodoInicio: string | null;
    periodoFim: string | null;
    limiteCards: number;
  };
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const txt = (k: string) => String(d.get(k) ?? "").trim();
    setSalvando(true);
    const r = await enviar("PATCH", "/api/ajustes", {
      avisoMin: Number(txt("aviso") || 0),
      periodoInicio: txt("inicio") || null,
      periodoFim: txt("fim") || null,
      limiteCards: Number(txt("limiteCards") || 0),
    });
    setSalvando(false);
    if (!r.ok) {
      setMsg({ ok: false, texto: Object.values(r.campos ?? {})[0]?.[0] ?? r.erro });
      return;
    }
    setMsg({
      ok: true,
      texto: r.enfileirado
        ? "Salvo no aparelho. Sincroniza quando a conexão voltar."
        : "Ajustes salvos.",
    });
    router.refresh();
  }

  return (
    <form className={a.form} onSubmit={salvar}>
      <div className={a.grade}>
        <label className={a.campo}>
          <span className={a.rotulo}>Início do semestre</span>
          <Campo
            type="date"
            name="inicio"
            defaultValue={inicial.periodoInicio ?? ""}
            className={a.entrada}
          />
        </label>
        <label className={a.campo}>
          <span className={a.rotulo}>Fim do semestre</span>
          <Campo
            type="date"
            name="fim"
            defaultValue={inicial.periodoFim ?? ""}
            className={a.entrada}
          />
        </label>
      </div>
      <p className={a.nota}>
        As aulas só aparecem entre o início e o fim do semestre. Sem datas, elas repetem sem fim.
      </p>
      <label className={a.campo}>
        <span className={a.rotulo}>Avisar quantos minutos antes das sessões de estudo</span>
        <Campo
          type="number"
          name="aviso"
          min={0}
          max={1440}
          defaultValue={inicial.avisoMin}
          className={a.entrada}
        />
      </label>
      <label className={a.campo}>
        <span className={a.rotulo}>Cards por dia na sessão de flashcards</span>
        <Campo
          type="number"
          name="limiteCards"
          min={1}
          max={500}
          defaultValue={inicial.limiteCards}
          className={a.entrada}
        />
      </label>
      {msg && (
        <p className={msg.ok ? undefined : a.erro} role="status">
          {msg.texto}
        </p>
      )}
      <div>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : "Salvar ajustes"}
        </Botao>
      </div>
    </form>
  );
}
