"use client";

import { useEffect } from "react";
import s from "@/components/telas/meta/Meta.module.css";
import { Botao } from "@/components/ui/Botao";
import { Vidro } from "@/components/ui/Vidro";

/** Falha ao montar uma aba da Meta: o vidro explica e deixa tentar de novo. */
export default function ErroDaMeta({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Vidro as="section" className={s.falha} role="alert">
      <h2>Não foi possível abrir a Meta</h2>
      <p>Seus registros estão guardados. Confira a conexão e tente de novo.</p>
      <Botao onClick={() => retry()}>Tentar de novo</Botao>
    </Vidro>
  );
}
