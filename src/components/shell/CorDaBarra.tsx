"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import type { Tema } from "@/lib/aparencia";
import { aplicarCorDaBarra } from "@/lib/cliente/cor-da-barra";

/**
 * No carregamento, a barra do sistema segue o tema escolhido em Ajustes e não só o do aparelho.
 * Refaz a cada rota porque o Next pode reescrever as metas de theme-color na navegação.
 */
export function CorDaBarra({ tema }: { tema: Tema }) {
  const rota = usePathname();
  useEffect(() => aplicarCorDaBarra(tema), [tema, rota]);
  return null;
}
