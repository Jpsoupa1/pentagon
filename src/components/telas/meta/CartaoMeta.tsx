import Link from "next/link";
import { perfilDaApi, refeicaoDoPlano } from "@/lib/meta/adaptadores";
import { formatarHora, formatarKcal } from "@/lib/meta/formato";
import { proximaRefeicao } from "@/lib/meta/linha-do-dia";
import { fracaoDaMeta, metaDoDia, totaisDoDia } from "@/lib/meta/totais";
import type { HojeApi } from "@/lib/meta-api";
import { Anel } from "../../ui/Anel";
import { Chevron } from "./Chevron";
import s from "./CartaoMeta.module.css";

/**
 * Card da Meta na Home: anéis de calorias e proteína, "X / meta kcal", "N de 5 refeições", a próxima
 * refeição e o treino do dia. Abre a Meta. `minutosAgora` é a hora local em minutos desde 0h.
 */
export function CartaoMeta({ hoje, minutosAgora }: { hoje: HojeApi; minutosAgora: number }) {
  const feitas = hoje.refeicoes.filter((r) => r.feito).map((r) => r.id);
  const totais = totaisDoDia(hoje.refeicoes.map(refeicaoDoPlano), feitas);
  const meta = metaDoDia(perfilDaApi(hoje.perfil));
  const proxima = proximaRefeicao(hoje.refeicoes, minutosAgora);
  const treino = hoje.treino_do_dia;
  return (
    <Link
      href="/meta"
      className={`vidro-regular toque eleva ${s.cartao}`}
      data-area="meta"
      data-destaque="verde"
    >
      <span className={s.topo}>
        <span className={s.rotulo}>Meta · hoje</span>
        <Chevron tamanho={16} className={s.seta} />
      </span>
      <span className={s.corpo}>
        <Anel
          tamanho={88}
          rotulo={`Calorias ${formatarKcal(totais.kcal)} de ${formatarKcal(meta.kcal)} e proteína ${Math.round(totais.proteinaG)} de ${Math.round(meta.proteinaG)} gramas`}
          aneis={[
            { valor: fracaoDaMeta(totais.kcal, meta.kcal), cor: "var(--destaque)" },
            { valor: fracaoDaMeta(totais.proteinaG, meta.proteinaG), cor: "var(--lembretes)" },
          ]}
        />
        <span className={s.texto}>
          <b>
            {formatarKcal(totais.kcal)} / {formatarKcal(meta.kcal)} kcal
          </b>
          <span className={s.apoio}>
            {totais.feitas} de {totais.total} refeições
          </span>
        </span>
      </span>
      <span className={s.rodape}>
        {proxima
          ? `Próxima: ${proxima.nome} às ${formatarHora(proxima.horario)}`
          : "Todas as refeições marcadas"}
      </span>
      <span className={s.rodape}>
        {treino
          ? `Treino ${treino.letra} · ${treino.nome}, ${formatarHora(treino.horario_inicio)} até ${formatarHora(treino.horario_fim)}`
          : "Descanso, sem treino hoje"}
      </span>
    </Link>
  );
}
