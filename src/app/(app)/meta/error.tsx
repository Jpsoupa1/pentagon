"use client";

import { useEffect } from "react";
import s from "@/components/telas/meta/Meta.module.css";
import { Botao } from "@/components/ui/Botao";
import { Celula } from "@/components/ui/Lista";

/** Falha ao montar uma aba da Meta: a célula explica e deixa tentar de novo. */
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
    <Celula className={s.falha} role="alert">
      <h2>Não foi possível abrir a Meta</h2>
      <p>Seus registros estão guardados. Confira a conexão e tente de novo.</p>
      <Botao onClick={() => retry()}>Tentar de novo</Botao>
    </Celula>
  );
}
