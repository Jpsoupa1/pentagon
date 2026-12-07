import { CabecalhoSecao, Celula } from "../../ui/Lista";
import { AnotarErro } from "../AnotarErro";
import { RevisaoEspacada, type ErroCliente } from "../RevisaoEspacada";
import s from "./Plano.module.css";

/**
 * O caderno de erros do dono, já que /estudos leva ao plano. Mostra os erros com revisão vencida
 * e o botão de anotar um novo; revisar usa a mesma rota de sempre.
 */
export function CadernoNoPlano({ erros, hoje }: { erros: ErroCliente[]; hoje: string }) {
  return (
    <section aria-labelledby="caderno-de-erros" className={s.secao}>
      <CabecalhoSecao
        titulo={
          <>
            <span id="caderno-de-erros">Caderno de erros</span>
            <span className={`${s.contagem} mono`}>{erros.length}</span>
          </>
        }
      />
      <Celula>
        <RevisaoEspacada erros={erros} />
        <AnotarErro variante="secundario" padrao={{ data: hoje, tema: "", origem: "pratica" }} />
      </Celula>
    </section>
  );
}
