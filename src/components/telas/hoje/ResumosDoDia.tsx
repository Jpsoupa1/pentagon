import s from "./ResumosDoDia.module.css";

type Resumo = { area: "meta" | "provas" | "estudos"; rotulo: string; valor: string; apoio: string };

/**
 * Células de resumo do notebook (900 px ou mais): kcal do dia na Meta, dias para a próxima prova
 * e minutos estudados hoje. `kcal` vem nulo para quem não recebe a Meta. `estudos` vem nulo e
 * `prova` indefinido se o carregamento do dia falhou: a célula some em vez de mostrar zero ou
 * "Sem prova". `prova` nulo é o caso real de nenhuma prova nos próximos 14 dias.
 */
export function ResumosDoDia({
  kcal,
  prova,
  estudos,
}: {
  kcal: { feitas: string; meta: string } | null;
  prova: { titulo: string; dias: number } | null | undefined;
  estudos: { feitoMin: number; metaMin: number } | null;
}) {
  const resumos: Resumo[] = [
    ...(kcal
      ? [
          {
            area: "meta" as const,
            rotulo: "Meta",
            valor: `${kcal.feitas} kcal`,
            apoio: `de ${kcal.meta} kcal`,
          },
        ]
      : []),
    ...(prova !== undefined
      ? [
          {
            area: "provas" as const,
            rotulo: "Provas",
            valor: prova
              ? prova.dias <= 0
                ? "Hoje"
                : `${prova.dias} ${prova.dias === 1 ? "dia" : "dias"}`
              : "Sem prova",
            apoio: prova ? prova.titulo : "Nenhuma nos próximos 14 dias",
          },
        ]
      : []),
    ...(estudos
      ? [
          {
            area: "estudos" as const,
            rotulo: "Estudos",
            valor: `${Math.round(estudos.feitoMin)} min`,
            apoio: `meta de ${estudos.metaMin} min`,
          },
        ]
      : []),
  ];
  return (
    <ul className={s.resumos} aria-label="Resumo do dia">
      {resumos.map((r) => (
        <li key={r.area} className={s.celula} data-area={r.area}>
          <span className={s.rotulo}>
            <span className={s.ponto} aria-hidden />
            {r.rotulo}
          </span>
          <span className={s.valor}>{r.valor}</span>
          <span className={s.apoio}>{r.apoio}</span>
        </li>
      ))}
    </ul>
  );
}
