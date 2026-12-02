import type { DiaApi, HojeApi } from "../meta-api";

// Estado da tela Hoje da Meta que muda na hora do toque (atualização otimista). Mesmas regras do
// servidor (`atualizarDia` em src/server/servicos/meta.ts), sem I/O: a tela aplica a ação aqui e só
// depois confirma com a API; se a API recusar, restaura o que a ação mudou.

export const AGUA_MAXIMA_ML = 10_000;
export const HISTORICO_DE_AGUA = 50;
/** Passo do botão "+ 250 ml". */
export const AGUA_PASSO_ML = 250;

export type EstadoDoDia = {
  /** Ids das refeições marcadas no dia. */
  feitas: string[];
  aguaMl: number;
  /** Variações aplicadas, da mais antiga para a mais nova (desfazer tira a última). */
  aguaHistorico: number[];
  creatina: boolean;
  whey: boolean;
  /** Peso opcional do dia (não oficial). */
  pesoKg: number | null;
};

export type AcaoDoDia =
  | { tipo: "refeicao"; id: string; feito: boolean }
  | { tipo: "agua_somar"; ml: number }
  | { tipo: "agua_corrigir"; ml: number }
  | { tipo: "agua_desfazer" }
  | { tipo: "suplemento"; qual: "creatina" | "whey"; valor: boolean }
  | { tipo: "peso"; kg: number | null }
  /** Volta ao que valia antes de uma ação recusada: só os campos que ela mexeu. */
  | { tipo: "restaurar"; parcial: Partial<EstadoDoDia> }
  /** O servidor é a fonte da verdade: a resposta de `PUT /api/meta/dia` substitui o que a tela supôs. */
  | { tipo: "servidor"; dia: DiaApi };

export function estadoInicial(hoje: Pick<HojeApi, "refeicoes" | "dia">): EstadoDoDia {
  return {
    feitas: hoje.refeicoes.filter((r) => r.feito).map((r) => r.id),
    aguaMl: hoje.dia.agua_ml,
    aguaHistorico: hoje.dia.agua_historico,
    creatina: hoje.dia.creatina,
    whey: hoje.dia.whey,
    pesoKg: hoje.dia.peso_opcional_kg,
  };
}

const limitarAgua = (ml: number) => Math.min(AGUA_MAXIMA_ML, Math.max(0, Math.round(ml)));

/** Água nova e o histórico depois de mudar o total (a variação entra no histórico). */
function mudarAgua(e: EstadoDoDia, total: number): EstadoDoDia {
  const novo = limitarAgua(total);
  if (novo === e.aguaMl) return e;
  return {
    ...e,
    aguaMl: novo,
    aguaHistorico: [...e.aguaHistorico, novo - e.aguaMl].slice(-HISTORICO_DE_AGUA),
  };
}

export function reduzirDia(e: EstadoDoDia, acao: AcaoDoDia): EstadoDoDia {
  switch (acao.tipo) {
    case "refeicao": {
      const sem = e.feitas.filter((id) => id !== acao.id);
      return { ...e, feitas: acao.feito ? [...sem, acao.id] : sem };
    }
    case "agua_somar":
      return mudarAgua(e, e.aguaMl + acao.ml);
    case "agua_corrigir":
      return mudarAgua(e, acao.ml);
    case "agua_desfazer": {
      const ultima = e.aguaHistorico.at(-1);
      if (ultima === undefined) return e;
      return {
        ...e,
        aguaMl: limitarAgua(e.aguaMl - ultima),
        aguaHistorico: e.aguaHistorico.slice(0, -1),
      };
    }
    case "suplemento":
      return { ...e, [acao.qual]: acao.valor };
    case "peso":
      return { ...e, pesoKg: acao.kg };
    case "restaurar":
      return { ...e, ...acao.parcial };
    case "servidor":
      return {
        ...e,
        aguaMl: acao.dia.agua_ml,
        aguaHistorico: acao.dia.agua_historico,
        creatina: acao.dia.creatina,
        whey: acao.dia.whey,
        pesoKg: acao.dia.peso_opcional_kg,
      };
  }
}

/** Corpo de `PUT /api/meta/dia` para cada ação que passa por ele (as refeições têm a própria rota). */
export function corpoDoDia(
  data: string,
  acao: Exclude<AcaoDoDia, { tipo: "refeicao" | "restaurar" | "servidor" }>,
) {
  switch (acao.tipo) {
    case "agua_somar":
      return { data, agua_delta: acao.ml };
    case "agua_corrigir":
      return { data, agua_ml: acao.ml };
    case "agua_desfazer":
      return { data, desfazer_agua: true as const };
    case "suplemento":
      return { data, [acao.qual]: acao.valor };
    case "peso":
      return { data, peso_opcional_kg: acao.kg };
  }
}

/**
 * A ação que desfaz `acao` quando a API a recusa, calculada com o estado de antes. Cada ação volta
 * só o seu pedaço (uma refeição, a água, um suplemento), para recusar uma não desfazer outra.
 */
export function acaoInversa(antes: EstadoDoDia, acao: AcaoDoDia): AcaoDoDia {
  switch (acao.tipo) {
    case "refeicao":
      return { tipo: "refeicao", id: acao.id, feito: !acao.feito };
    case "agua_somar":
    case "agua_corrigir":
    case "agua_desfazer":
      return {
        tipo: "restaurar",
        parcial: { aguaMl: antes.aguaMl, aguaHistorico: antes.aguaHistorico },
      };
    case "suplemento":
      return { tipo: "suplemento", qual: acao.qual, valor: antes[acao.qual] };
    case "peso":
      return { tipo: "peso", kg: antes.pesoKg };
    case "restaurar":
    case "servidor":
      return acao;
  }
}
