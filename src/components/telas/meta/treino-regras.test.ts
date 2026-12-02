import { describe, expect, it } from "vitest";
import type { SerieApi } from "@/lib/meta-api";
import {
  ehPesado,
  estadoInicial,
  herdarCarga,
  horaCurta,
  lerNumero,
  linhasIniciais,
  novaChave,
  primeiroEmAberto,
  resumoDoExercicio,
  resumoLocal,
  sugestaoDoExercicio,
  textoDaSugestao,
  textoDoDescanso,
  ultimaVez,
  trocarVariante,
  validarSerie,
  varianteInicial,
  type ExercicioDaFicha,
  type LinhaSerie,
} from "./treino-regras";

function exercicio(sobre: Partial<ExercicioDaFicha> = {}): ExercicioDaFicha {
  return {
    id: "ex-1",
    ordem: 1,
    nome: "Agachamento livre",
    series: 4,
    reps_min: 6,
    reps_max: 10,
    por_perna: false,
    descanso_s: 120,
    incremento_kg: 2.5,
    variantes: [],
    apelidos: [],
    ultima_sessao: null,
    ...sobre,
  };
}

const sessaoAnterior = (
  series: { carga_kg: number; reps: number; variante?: string | null }[],
) => ({
  sessao_id: "s-0",
  data: "2026-12-01",
  concluido_em: "2026-12-01T20:00:00.000Z",
  series: series.map((s, i) => ({ numero: i + 1, variante: null, ...s })),
});

const gravada = (sobre: Partial<SerieApi>): SerieApi => ({
  id: "g",
  sessao_id: "s-1",
  exercicio_id: "ex-1",
  numero: 1,
  carga_kg: 60,
  reps: 8,
  concluida: true,
  variante: null,
  registrado_em: "2026-12-02T19:00:00.000Z",
  chave_idem: "chave-gravada",
  ...sobre,
});

describe("lerNumero", () => {
  it("aceita vírgula, ponto e espaços", () => {
    expect(lerNumero("62,5")).toBe(62.5);
    expect(lerNumero("62.5")).toBe(62.5);
    expect(lerNumero(" 62 ")).toBe(62);
    expect(lerNumero("0")).toBe(0);
  });

  it("recusa vazio, negativo, texto e mais de duas casas", () => {
    for (const ruim of ["", " ", "-5", "abc", "6,2,5", "1e3", "62,555"]) {
      expect(lerNumero(ruim), ruim).toBeNull();
    }
  });
});

describe("validarSerie", () => {
  it("aceita carga e repetições dentro dos limites do servidor", () => {
    expect(validarSerie({ carga: "62,5", reps: "8" })).toEqual({
      ok: true,
      cargaKg: 62.5,
      reps: 8,
    });
    expect(validarSerie({ carga: "500", reps: "50" })).toEqual({
      ok: true,
      cargaKg: 500,
      reps: 50,
    });
  });

  it("abdômen: carga zero vale", () => {
    expect(validarSerie({ carga: "0", reps: "15" })).toEqual({ ok: true, cargaKg: 0, reps: 15 });
  });

  it("carga vazia ou acima de 500 kg é recusada na carga", () => {
    expect(validarSerie({ carga: "", reps: "8" })).toMatchObject({ ok: false, campo: "carga" });
    expect(validarSerie({ carga: "500,5", reps: "8" })).toMatchObject({
      ok: false,
      campo: "carga",
    });
  });

  it("repetição vazia, zero, acima de 50 ou decimal é recusada nas reps", () => {
    for (const reps of ["", "0", "51", "7,5", "x"]) {
      expect(validarSerie({ carga: "60", reps }), reps).toMatchObject({ ok: false, campo: "reps" });
    }
  });
});

describe("textos do exercício", () => {
  it("pesado é o de descanso longo", () => {
    expect(ehPesado(exercicio({ descanso_s: 120 }))).toBe(true);
    expect(ehPesado(exercicio({ descanso_s: 60 }))).toBe(false);
  });

  it("descanso em minutos e segundos", () => {
    expect(textoDoDescanso(120)).toBe("2 min");
    expect(textoDoDescanso(90)).toBe("1 min 30 s");
    expect(textoDoDescanso(45)).toBe("45 s");
  });

  it("resumo igual ao do mockup e com reps por perna no afundo", () => {
    expect(resumoDoExercicio(exercicio())).toBe("4 × 6 a 10 · descanso 2 min");
    const afundo = exercicio({
      series: 3,
      reps_min: 10,
      reps_max: 10,
      por_perna: true,
      descanso_s: 60,
    });
    expect(resumoDoExercicio(afundo)).toBe("3 × 10 por perna · descanso 1 min");
  });

  it("horário do treino vem do dado", () => {
    expect(horaCurta("16:00")).toBe("16h00");
    expect(horaCurta("17:20")).toBe("17h20");
  });
});

describe("variante", () => {
  const barra = exercicio({ variantes: ["Remada sentada", "Serrote"] });

  it("sem variantes devolve null", () => {
    expect(varianteInicial(exercicio(), [])).toBeNull();
  });

  it("começa pela primeira, pela da última sessão ou pela já usada hoje", () => {
    expect(varianteInicial(barra, [])).toBe("Remada sentada");
    const comUltima = exercicio({
      variantes: barra.variantes,
      ultima_sessao: sessaoAnterior([{ carga_kg: 40, reps: 10, variante: "Serrote" }]),
    });
    expect(varianteInicial(comUltima, [])).toBe("Serrote");
    expect(varianteInicial(comUltima, [gravada({ variante: "Remada sentada" })])).toBe(
      "Remada sentada",
    );
  });

  it("a última vez só conta a série da mesma variante", () => {
    const e = exercicio({
      variantes: barra.variantes,
      ultima_sessao: sessaoAnterior([{ carga_kg: 40, reps: 10, variante: "Serrote" }]),
    });
    expect(ultimaVez(e, "Serrote")).toHaveLength(1);
    expect(ultimaVez(e, "Remada sentada")).toHaveLength(0);
    expect(sugestaoDoExercicio(e, "Remada sentada")).toEqual({ tipo: "definir" });
  });
});

describe("sugestão", () => {
  const todasNoTopo = (carga: number) =>
    sessaoAnterior(Array.from({ length: 4 }, () => ({ carga_kg: carga, reps: 10 })));

  it("sem histórico pede a carga inicial", () => {
    const s = sugestaoDoExercicio(exercicio(), null);
    expect(s).toEqual({ tipo: "definir" });
    expect(textoDaSugestao(s, exercicio())).toBe("Defina a carga inicial.");
  });

  it("todas as séries no topo: 60 kg sobe para 62,5 kg", () => {
    const e = exercicio({ ultima_sessao: todasNoTopo(60) });
    const s = sugestaoDoExercicio(e, null);
    expect(s).toEqual({ tipo: "subir", cargaKg: 62.5, saltoMaior: false });
    expect(textoDaSugestao(s, e)).toBe(
      "na última vez você bateu 10 reps em todas as séries. Suba para 62,5 kg.",
    );
  });

  it("salto acima de 5% leva aviso", () => {
    const e = exercicio({ ultima_sessao: todasNoTopo(20) });
    const s = sugestaoDoExercicio(e, null);
    expect(s).toMatchObject({ tipo: "subir", cargaKg: 22.5, saltoMaior: true });
    expect(textoDaSugestao(s, e)).toContain("O salto passa de 5%");
  });

  it("série abaixo do topo mantém a carga", () => {
    const e = exercicio({
      ultima_sessao: sessaoAnterior([
        { carga_kg: 60, reps: 10 },
        { carga_kg: 60, reps: 10 },
        { carga_kg: 60, reps: 9 },
        { carga_kg: 60, reps: 8 },
      ]),
    });
    const s = sugestaoDoExercicio(e, null);
    expect(s).toEqual({ tipo: "manter", cargaKg: 60 });
    expect(textoDaSugestao(s, e)).toBe("mantenha 60 kg e busque 10 reps em todas as séries.");
  });
});

describe("linhasIniciais", () => {
  it("cada série nasce com a carga sugerida e as reps em branco", () => {
    const e = exercicio({
      ultima_sessao: sessaoAnterior(Array.from({ length: 4 }, () => ({ carga_kg: 60, reps: 10 }))),
    });
    const linhas = linhasIniciais(e, [], sugestaoDoExercicio(e, null), null);
    expect(linhas.map((l) => [l.numero, l.carga, l.reps, l.concluida])).toEqual([
      [1, "62,5", "", false],
      [2, "62,5", "", false],
      [3, "62,5", "", false],
      [4, "62,5", "", false],
    ]);
  });

  it("sem histórico a carga fica em branco", () => {
    const linhas = linhasIniciais(exercicio(), [], { tipo: "definir" }, null);
    expect(linhas.every((l) => l.carga === "")).toBe(true);
  });

  it("série já gravada hoje volta como estava, com o valor salvo para reverter", () => {
    const linhas = linhasIniciais(
      exercicio(),
      [gravada({ carga_kg: 62.5, reps: 9 })],
      { tipo: "definir" },
      null,
    );
    expect(linhas[0]).toMatchObject({
      carga: "62,5",
      reps: "9",
      concluida: true,
      salvo: { carga: "62,5", reps: "9", concluida: true },
    });
    expect(linhas[1]).toMatchObject({ concluida: false, salvo: null });
  });

  it("ignora série gravada de outro exercício", () => {
    const linhas = linhasIniciais(
      exercicio(),
      [gravada({ exercicio_id: "outro" })],
      { tipo: "definir" },
      null,
    );
    expect(linhas[0].concluida).toBe(false);
  });
});

describe("herdarCarga", () => {
  const base = linhasIniciais(exercicio(), [], { tipo: "definir" }, null);

  it("as séries seguintes sem mexida herdam a carga", () => {
    const novas = herdarCarga(base, 1, "70");
    expect(novas.map((l) => l.carga)).toEqual(["", "70", "70", "70"]);
  });

  it("não mexe em série anterior, feita ou já editada pelo aluno", () => {
    const linhas: LinhaSerie[] = base.map((l) =>
      l.numero === 3
        ? { ...l, carga: "55", cargaEditada: true }
        : l.numero === 4
          ? { ...l, concluida: true }
          : l,
    );
    const novas = herdarCarga(linhas, 1, "70");
    expect(novas.map((l) => l.carga)).toEqual(["", "70", "55", ""]);
  });
});

describe("primeiroEmAberto", () => {
  it("escolhe o primeiro exercício com série em aberto", () => {
    const a = exercicio({ id: "a", series: 1 });
    const b = exercicio({ id: "b", series: 1 });
    const feita = linhasIniciais(a, [gravada({ exercicio_id: "a" })], { tipo: "definir" }, null);
    const aberta = linhasIniciais(b, [], { tipo: "definir" }, null);
    expect(primeiroEmAberto([a, b], { a: feita, b: aberta })).toBe("b");
  });

  it("com tudo feito volta ao primeiro", () => {
    const a = exercicio({ id: "a", series: 1 });
    const feita = linhasIniciais(a, [gravada({ exercicio_id: "a" })], { tipo: "definir" }, null);
    expect(primeiroEmAberto([a], { a: feita })).toBe("a");
  });
});

describe("resumoLocal", () => {
  const a = exercicio({ id: "a", nome: "Agachamento livre", series: 4 });
  const b = exercicio({ id: "b", nome: "Stiff", series: 3 });

  it("conta séries feitas, volume e exercícios com série em aberto", () => {
    const linhasA = linhasIniciais(
      a,
      [
        gravada({ exercicio_id: "a", numero: 1, carga_kg: 60, reps: 8 }),
        gravada({ exercicio_id: "a", numero: 2, carga_kg: 62.5, reps: 6 }),
      ],
      { tipo: "definir" },
      null,
    );
    const linhasB = linhasIniciais(b, [], { tipo: "definir" }, null);
    const r = resumoLocal([a, b], { a: linhasA, b: linhasB });
    expect(r.feitas).toBe(2);
    expect(r.previstas).toBe(7);
    expect(r.volumeKg).toBe(60 * 8 + 62.5 * 6);
    expect(r.abertos).toEqual([
      { id: "a", nome: "Agachamento livre", abertas: 2, total: 4 },
      { id: "b", nome: "Stiff", abertas: 3, total: 3 },
    ]);
  });

  it("tudo feito não deixa série aberta", () => {
    const linhasA = linhasIniciais(
      a,
      [1, 2, 3, 4].map((n) => gravada({ exercicio_id: "a", numero: n })),
      { tipo: "definir" },
      null,
    );
    expect(resumoLocal([a], { a: linhasA }).abertos).toEqual([]);
  });

  it("série marcada com valor inválido não entra na conta nem como feita", () => {
    const linhas = linhasIniciais(a, [], { tipo: "definir" }, null).map((l) =>
      l.numero === 1 ? { ...l, concluida: true, carga: "", reps: "" } : l,
    );
    const r = resumoLocal([a], { a: linhas });
    expect(r.feitas).toBe(0);
    expect(r.abertos[0].abertas).toBe(4);
  });
});

describe("novaChave", () => {
  it("gera chaves diferentes com pelo menos 8 caracteres (mínimo da API)", () => {
    const a = novaChave();
    const b = novaChave();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(8);
  });
});

describe("estadoInicial", () => {
  it("monta variante e linhas de cada exercício, com a série gravada hoje no lugar", () => {
    const barra = exercicio({
      id: "barra",
      series: 2,
      variantes: ["Remada sentada", "Serrote"],
      ultima_sessao: sessaoAnterior([{ carga_kg: 40, reps: 10, variante: "Serrote" }]),
    });
    const stiff = exercicio({ id: "stiff", series: 2 });
    const { variantes, linhas } = estadoInicial({
      exercicios: [barra, stiff],
      sessao_aberta: {
        id: "s-1",
        treino_id: "t",
        data: "2026-12-02",
        iniciado_em: "2026-12-02T19:00:00.000Z",
        concluido_em: null,
        series: [gravada({ exercicio_id: "stiff", numero: 1, carga_kg: 50, reps: 9 })],
      },
    });
    expect(variantes).toEqual({ barra: "Serrote", stiff: null });
    expect(linhas.barra.map((l) => l.variante)).toEqual(["Serrote", "Serrote"]);
    expect(linhas.stiff[0]).toMatchObject({ carga: "50", reps: "9", concluida: true });
    expect(linhas.stiff[1].concluida).toBe(false);
  });
});

describe("trocarVariante", () => {
  const barra = exercicio({
    series: 3,
    variantes: ["Remada sentada", "Serrote"],
    ultima_sessao: sessaoAnterior(
      Array.from({ length: 3 }, () => ({ carga_kg: 40, reps: 10, variante: "Serrote" })),
    ),
  });
  const base = () => linhasIniciais(barra, [], sugestaoDoExercicio(barra, "Serrote"), "Serrote");

  it("refaz a carga das séries abertas: sem histórico na outra variante, a carga some", () => {
    const linhas = base();
    expect(linhas[0].carga).toBe("42,5");
    const trocadas = trocarVariante(barra, linhas, "Remada sentada");
    expect(trocadas.map((l) => [l.variante, l.carga])).toEqual([
      ["Remada sentada", ""],
      ["Remada sentada", ""],
      ["Remada sentada", ""],
    ]);
  });

  it("não mexe em série feita ou gravada, e respeita a carga já digitada", () => {
    const [um, dois, tres] = base();
    const linhas: LinhaSerie[] = [
      { ...um, concluida: true },
      { ...dois, cargaEditada: true, carga: "30" },
      tres,
    ];
    const trocadas = trocarVariante(barra, linhas, "Remada sentada");
    expect(trocadas[0]).toEqual(linhas[0]);
    expect(trocadas[1]).toMatchObject({ variante: "Remada sentada", carga: "30" });
    expect(trocadas[2]).toMatchObject({ variante: "Remada sentada", carga: "" });
  });
});
