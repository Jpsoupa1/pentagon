import type { CSSProperties } from "react";
import { Icone, type NomeIcone } from "../../shell/icones";
import s from "./Ajustes.module.css";

/**
 * Quadrado colorido do app Ajustes do iOS: 29 px, raio 7, ícone branco. Só a tela de Ajustes usa;
 * `cor` é um token de área ou de texto (por exemplo "var(--lembretes)").
 */
export function IconeAjuste({ nome, cor }: { nome: NomeIcone; cor: string }) {
  return (
    <span className={s.quadrado} style={{ "--cor": cor } as CSSProperties} aria-hidden>
      <Icone nome={nome} tamanho={18} />
    </span>
  );
}
