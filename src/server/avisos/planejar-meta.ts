import { addDias, diaDaSemana, paraUtc } from "@/lib/tempo";
import { JANELA_MS, type AvisoDesejado } from "./planejar";

// Avisos da Meta (pesagem, creatina, refeições e treino). Regras puras: o serviço lê o banco e
// entrega os dados; aqui só se decide o que deve estar agendado.

const TERCA = 2;

export type LembreteDoPerfil = { ativo: boolean; horario: string };

export type EntradaMeta = {
  pesagem: LembreteDoPerfil;
  creatina: LembreteDoPerfil;
  /** `horario` já é o efetivo: o do lembrete, ou o da refeição se o lembrete não tem o seu. */
  refeicoes: { id: string; nome: string; horario: string; itens: string[]; ativo: boolean }[];
  /** O horário do aviso do treino é o do início do treino. */
  treinos: { id: string; nome: string; diaSemana: number; horario: string; ativo: boolean }[];
  /** `<data>:<id da refeição>` das refeições já marcadas: não tocam. */
  refeicoesFeitas: ReadonlySet<string>;
  /** Datas em que a creatina já foi tomada. */
  creatinaTomada: ReadonlySet<string>;
};

/** "whey, banana e aveia": lista em português para o texto do aviso. */
export function listaEmTexto(itens: string[]) {
  const nomes = itens.map((i) => i.toLowerCase());
  if (nomes.length < 2) return nomes.join("");
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

export const textoDaPesagem = () => ({
  titulo: "Pesagem de hoje",
  corpo: "Pese em jejum e registre na Meta.",
});
export const textoDaCreatina = () => ({ titulo: "Creatina", corpo: "Hora de tomar a creatina." });
export const textoDaRefeicao = (nome: string, itens: string[]) => ({
  titulo: `${nome} agora${itens.length ? `: ${listaEmTexto(itens)}` : ""}`,
  corpo: "Toque para marcar na Meta.",
});
export const textoDoTreino = (nome: string, horario: string) => ({
  titulo: `Treino às ${horario.replace(":", "h")}`,
  corpo: nome,
});

/** Avisos da Meta nas próximas 48 h. Quem chama já conferiu que o usuário usa a Meta e `notif_meta`. */
export function avisosDaMeta(
  e: EntradaMeta,
  hoje: string,
  agora: Date,
  fuso: string,
): AvisoDesejado[] {
  const saida: AvisoDesejado[] = [];
  const fim = agora.getTime() + JANELA_MS;
  const incluir = (
    data: string,
    horario: string,
    alvoId: string,
    texto: { titulo: string; corpo: string },
  ) => {
    const enviarEm = paraUtc(data, horario.slice(0, 5), fuso);
    if (enviarEm.getTime() <= agora.getTime() || enviarEm.getTime() > fim) return;
    saida.push({ alvoTipo: "meta", alvoId, ocorrencia: data, enviarEm, ...texto, url: "/meta" });
  };

  // Três dias cobrem a janela de 48 h em qualquer hora do dia.
  for (let i = 0; i <= 2; i++) {
    const data = addDias(hoje, i);
    const dia = diaDaSemana(data);
    if (e.pesagem.ativo && dia === TERCA) {
      incluir(data, e.pesagem.horario, `pesagem:${data}`, textoDaPesagem());
    }
    if (e.creatina.ativo && !e.creatinaTomada.has(data)) {
      incluir(data, e.creatina.horario, `creatina:${data}`, textoDaCreatina());
    }
    for (const r of e.refeicoes) {
      if (!r.ativo || e.refeicoesFeitas.has(`${data}:${r.id}`)) continue;
      incluir(data, r.horario, `refeicao:${r.id}:${data}`, textoDaRefeicao(r.nome, r.itens));
    }
    for (const t of e.treinos) {
      if (!t.ativo || t.diaSemana !== dia) continue;
      incluir(
        data,
        t.horario,
        `treino:${t.id}:${data}`,
        textoDoTreino(t.nome, t.horario.slice(0, 5)),
      );
    }
  }
  return saida;
}
