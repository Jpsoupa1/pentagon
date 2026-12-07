import { CaixaSelecao } from "@/components/ui/CaixaSelecao";
import { ListaAgrupada } from "@/components/ui/Lista";
import s from "./Plano.module.css";

/** Lista de caixas de seleção; quem marca é o servidor, a tela só mostra o que ele devolveu. */
export function Checklist({
  titulo,
  itens,
  marcados,
  desabilitado,
  aoAlternar,
}: {
  titulo: string;
  itens: readonly string[];
  marcados: readonly number[];
  desabilitado: boolean;
  aoAlternar: (indice: number, feito: boolean) => void;
}) {
  return (
    <fieldset className={s.grupoChecks}>
      <legend className={s.rotulo}>{titulo}</legend>
      <ListaAgrupada>
        {itens.map((texto, i) => (
          <li key={texto} className={s.item}>
            <CaixaSelecao
              checked={marcados.includes(i)}
              disabled={desabilitado}
              onChange={(e) => aoAlternar(i, e.target.checked)}
            >
              {texto}
            </CaixaSelecao>
          </li>
        ))}
      </ListaAgrupada>
    </fieldset>
  );
}
