"use client";

import { Botao } from "@/components/ui/Botao";
import { FolhaInferior } from "@/components/ui/FolhaInferior";
import { formatarKg } from "@/lib/meta/formato";
import { formatarVolume, type ResumoLocal } from "./treino-regras";
import type { Fim } from "./useTreinoSessao";
import s from "./Treino.module.css";

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

function Tile({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className={s.tile}>
      <span>{rotulo}</span>
      <strong>{valor}</strong>
    </div>
  );
}

/** Antes de concluir: quantas séries ficaram em aberto e o que já foi feito. */
function Confirmar({
  resumo,
  concluindo,
  erro,
  aoConfirmar,
  aoFechar,
}: {
  resumo: ResumoLocal;
  concluindo: boolean;
  erro: string | null;
  aoConfirmar: () => void;
  aoFechar: () => void;
}) {
  const abertas = resumo.previstas - resumo.feitas;
  if (resumo.feitas === 0) {
    return (
      <div className={s.folha}>
        <p className={s.paragrafo}>
          Nenhuma série registrada ainda. Conclua ao menos uma antes de encerrar o treino.
        </p>
        <Botao variante="secundario" onClick={aoFechar}>
          Voltar ao treino
        </Botao>
      </div>
    );
  }
  return (
    <div className={s.folha}>
      <div className={s.tiles}>
        <Tile rotulo="Séries" valor={`${resumo.feitas} de ${resumo.previstas}`} />
        <Tile rotulo="Volume" valor={`${formatarVolume(resumo.volumeKg)} kg`} />
      </div>
      {abertas > 0 ? (
        <>
          <p className={s.paragrafo} role="status">
            Ainda {plural(abertas, "há 1 série", `há ${abertas} séries`)} em aberto. Se concluir
            agora, elas não entram no treino.
          </p>
          <ul className={s.listaSimples}>
            {resumo.abertos.map((a) => (
              <li key={a.id}>
                {a.nome}: {a.abertas} de {a.total} em aberto
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className={s.paragrafo}>Todas as séries foram feitas.</p>
      )}
      {erro && (
        <p className={s.erro} role="alert">
          {erro}
        </p>
      )}
      <div className={s.acoes}>
        <Botao largo disabled={concluindo} onClick={aoConfirmar}>
          {abertas > 0 ? "Concluir mesmo assim" : "Concluir treino"}
        </Botao>
        <Botao largo variante="secundario" onClick={aoFechar}>
          Voltar ao treino
        </Botao>
      </div>
    </div>
  );
}

/** Depois de concluir: séries, volume, duração e recordes de carga. */
function Resumo({ fim, aoFechar }: { fim: Fim; aoFechar: () => void }) {
  const local = fim.origem === "local";
  const feitas = local ? fim.resumo.feitas : fim.resumo.series_feitas;
  const previstas = local ? fim.resumo.previstas : fim.resumo.series_previstas;
  const volume = local ? fim.resumo.volumeKg : fim.resumo.volume_kg;
  return (
    <div className={s.folha}>
      <div className={s.tiles}>
        <Tile rotulo="Séries" valor={`${feitas} de ${previstas}`} />
        <Tile rotulo="Volume" valor={`${formatarVolume(volume)} kg`} />
        {!local && <Tile rotulo="Duração" valor={`${fim.resumo.duracao_min} min`} />}
      </div>
      {local ? (
        <p className={s.paragrafo} role="status">
          Sem conexão. O treino fica guardado neste aparelho e conclui quando a internet voltar. Os
          recordes aparecem depois.
        </p>
      ) : fim.resumo.recordes.length > 0 ? (
        <>
          <h3 className="tx-cabeca">
            {plural(fim.resumo.recordes.length, "Recorde de carga", "Recordes de carga")}
          </h3>
          <ul className={s.listaSimples}>
            {fim.resumo.recordes.map((r) => (
              <li key={r.exercicio_id}>
                {r.nome}: {formatarKg(r.carga_kg)} kg (antes {formatarKg(r.anterior_kg)} kg)
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className={s.paragrafo}>
          Nenhum recorde de carga desta vez. A constância é o que conta.
        </p>
      )}
      <Botao largo onClick={aoFechar}>
        Fechar
      </Botao>
    </div>
  );
}

/**
 * "Concluir" do grupo de vidro do topo: vidro colorido (glass-tinted) na cor da área. Depois de
 * concluir vira "Ver resumo". Vai dentro do `botoes` do CabecalhoPagina.
 */
export function BotaoConcluir({
  concluido,
  desabilitado,
  aoClicar,
}: {
  concluido: boolean;
  desabilitado: boolean;
  aoClicar: () => void;
}) {
  return (
    <Botao className={s.concluir} disabled={desabilitado} onClick={aoClicar}>
      {concluido ? "Ver resumo" : "Concluir"}
    </Botao>
  );
}

/** Sheet do Concluir: pergunta se há séries abertas e, depois, mostra o resumo do treino. */
export function TreinoConcluir({
  aberta,
  aoFechar,
  resumo,
  fim,
  concluindo,
  erro,
  aoConfirmar,
}: {
  aberta: boolean;
  aoFechar: () => void;
  resumo: ResumoLocal;
  fim: Fim | null;
  concluindo: boolean;
  erro: string | null;
  aoConfirmar: () => void;
}) {
  return (
    <FolhaInferior
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={fim ? "Treino concluído" : "Concluir o treino?"}
    >
      {fim ? (
        <Resumo fim={fim} aoFechar={aoFechar} />
      ) : (
        <Confirmar
          resumo={resumo}
          concluindo={concluindo}
          erro={erro}
          aoConfirmar={aoConfirmar}
          aoFechar={aoFechar}
        />
      )}
    </FolhaInferior>
  );
}
