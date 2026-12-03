import { Celula } from "../../ui/Lista";
import { CabecalhoPagina } from "../../ui/Pagina";
import { ImportarPlano } from "./ImportarPlano";
import s from "./ImportarPlano.module.css";

/**
 * Estado vazio da Meta, só para o dono que ainda não importou o plano. O plano de verdade nunca
 * está no repositório: vem de um arquivo JSON que o dono cola ou escolhe aqui.
 */
export function MetaSemPlano() {
  return (
    <>
      <CabecalhoPagina sobre="Meta" titulo="Importar plano" />
      <Celula className={s.vazio} aria-labelledby="meta-sem-plano">
        <h2 id="meta-sem-plano">Sua Meta ainda não tem plano</h2>
        <p>
          Importe o plano com o perfil, as refeições e os treinos. Cole o JSON ou escolha o arquivo.
          Depois da importação você pode trocar o plano pelos Ajustes.
        </p>
        <ImportarPlano modo="primeiro" />
      </Celula>
    </>
  );
}
