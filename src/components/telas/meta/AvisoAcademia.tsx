"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviar } from "@/lib/cliente/api";
import { Botao } from "../../ui/Botao";
import { Vidro } from "../../ui/Vidro";
import s from "./Meta.module.css";

/**
 * Aviso de que a Academia antiga continua na Agenda. Aparece uma vez: "Entendi" dispensa no
 * servidor e ele não volta. Sem conexão o aviso fica e a pessoa tenta de novo.
 */
export function AvisoAcademia({ texto }: { texto: string }) {
  const router = useRouter();
  const [visivel, setVisivel] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  async function dispensar() {
    setErro(null);
    const r = await enviar("DELETE", "/api/meta/aviso-academia", undefined, { semFila: true });
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    setVisivel(false);
    router.refresh();
  }

  if (!visivel) return null;
  return (
    <Vidro as="section" className={s.aviso} aria-label="Aviso sobre a Academia">
      <div className={s.avisoTexto}>
        <p>{texto}</p>
        <div className={s.avisoAcoes}>
          <Botao pequeno variante="secundario" onClick={dispensar}>
            Entendi
          </Botao>
        </div>
        {erro && (
          <p role="alert" className={s.erro}>
            {erro}
          </p>
        )}
      </div>
    </Vidro>
  );
}
