import { Botao } from "@/components/ui/Botao";
import { CabecalhoSecao, ListaAgrupada } from "@/components/ui/Lista";
import { Checklist } from "./Checklist";
import type { PlanoIniciado } from "./comum";
import s from "./Plano.module.css";

/** Aparece só quando o estado traz o recrutamento (depois de B5 e C8). */
export function Recrutamento({
  recrutamento,
  ocupado,
  aoMarcar,
  aoSomar,
}: {
  recrutamento: NonNullable<PlanoIniciado["recrutamento"]>;
  ocupado: boolean;
  aoMarcar: (indice: number, feito: boolean) => void;
  aoSomar: (chave: string) => void;
}) {
  return (
    <section aria-labelledby="recrutamento" className={s.secao}>
      <CabecalhoSecao titulo={<span id="recrutamento">Recrutamento</span>} />
      <Checklist
        titulo="Checklist"
        itens={recrutamento.checklist.map((c) => c.texto)}
        marcados={recrutamento.checklist.flatMap((c, i) => (c.feito ? [i] : []))}
        desabilitado={ocupado}
        aoAlternar={aoMarcar}
      />
      <ListaAgrupada>
        {recrutamento.contadores.map((c) => (
          <li key={c.chave} className={s.item}>
            <span>
              {c.titulo}: {c.feitas} de {c.metaSemanal} nesta semana
            </span>
            <Botao
              variante="secundario"
              disabled={ocupado}
              onClick={() => aoSomar(c.chave)}
              aria-label={`Registrar mais uma: ${c.titulo}`}
            >
              Mais uma
            </Botao>
          </li>
        ))}
      </ListaAgrupada>
    </section>
  );
}
