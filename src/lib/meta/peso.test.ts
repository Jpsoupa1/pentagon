import { describe, expect, it } from "vitest";
import {
  aplicarAjuste,
  avaliarRegraSemanal,
  carboDoAjuste,
  dataEstimada,
  faixaPlanejadaMeta2,
  metaAtiva,
  ritmoRecente,
  ritmosSemanais,
} from "./peso";
import type { AjusteMeta, Pesagem } from "./tipos";

const perfil = { limiarBaixo: 0.25, limiarAlto: 0.6, kcalSomar: 250, kcalTirar: 200 };

/** Pesagem oficial; o id é a própria data para o teste poder conferir a base da sugestão. */
const oficial = (data: string, pesoKg: number): Pesagem => ({
  id: data,
  data,
  pesoKg,
  oficial: true,
});

const decidido = (
  status: "aplicado" | "dispensado",
  decididoEm: string,
  tipo: "somar" | "tirar" = "somar",
): AjusteMeta => ({
  data: decididoEm.slice(0, 10),
  tipo,
  kcal: tipo === "somar" ? 250 : 200,
  carboG: tipo === "somar" ? 62 : 50,
  status,
  decididoEm: new Date(decididoEm),
});

const pendente: AjusteMeta = {
  data: "2026-12-15",
  tipo: "somar",
  kcal: 250,
  carboG: 62,
  status: "pendente",
  decididoEm: null,
};

describe("ritmosSemanais", () => {
  it("calcula diferença sobre dias vezes 7, com intervalos de 5, 9 e 13 dias", () => {
    const r = ritmosSemanais([
      oficial("2026-12-01", 64.4),
      oficial("2026-12-06", 64.6), // 5 dias: 0,2 / 5 * 7
      oficial("2026-12-15", 64.8), // 9 dias: 0,2 / 9 * 7
      oficial("2026-12-28", 65.1), // 13 dias: 0,3 / 13 * 7
    ]);
    expect(r.map((x) => x.dias)).toEqual([5, 9, 13]);
    expect(r.map((x) => x.kgPorSemana)).toEqual([0.28, 0.156, 0.162]);
    expect(r[0]).toMatchObject({ de: "2026-12-01", ate: "2026-12-06" });
  });

  it("intervalo semanal exato não gera ruído de ponto flutuante", () => {
    const r = ritmosSemanais([oficial("2026-12-01", 64.4), oficial("2026-12-08", 64.6)]);
    expect(r[0].kgPorSemana).toBe(0.2);
  });

  it("ritmo negativo quando o peso cai", () => {
    const r = ritmosSemanais([oficial("2026-12-01", 64.4), oficial("2026-12-08", 64.1)]);
    expect(r[0].kgPorSemana).toBe(-0.3);
  });

  it("ignora pesagem não oficial e ordena por data", () => {
    const r = ritmosSemanais([
      oficial("2026-12-15", 64.8),
      { data: "2026-12-10", pesoKg: 90, oficial: false },
      oficial("2026-12-01", 64.4),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ de: "2026-12-01", ate: "2026-12-15", kgPorSemana: 0.2 });
  });

  it("menos de duas oficiais não tem ritmo; mesma data é ignorada", () => {
    expect(ritmosSemanais([])).toEqual([]);
    expect(ritmosSemanais([oficial("2026-12-01", 64.4)])).toEqual([]);
    expect(ritmosSemanais([oficial("2026-12-01", 64.4), oficial("2026-12-01", 64.5)])).toEqual([]);
  });
});

describe("ritmoRecente", () => {
  it("usa a variação entre a oficial de duas pesagens atrás e a última", () => {
    const r = ritmoRecente([
      oficial("2026-12-01", 70),
      oficial("2026-12-08", 64.4),
      oficial("2026-12-15", 64.6),
      oficial("2026-12-22", 64.8),
    ]);
    expect(r).toBe(0.2);
  });

  it("com poucas pesagens usa todas; sem par devolve null", () => {
    expect(ritmoRecente([oficial("2026-12-01", 64.4), oficial("2026-12-08", 64.6)])).toBe(0.2);
    expect(ritmoRecente([oficial("2026-12-01", 64.4)])).toBeNull();
  });
});

describe("avaliarRegraSemanal", () => {
  const regra = (oficiais: Pesagem[], ajustes: AjusteMeta[], hoje: string) =>
    avaliarRegraSemanal({ oficiais, perfil, ajustes, hoje });

  const baixas = [
    oficial("2026-12-01", 64.4),
    oficial("2026-12-08", 64.6), // 0,2 por semana
    oficial("2026-12-15", 64.7), // 0,1 por semana
  ];

  it("dois ritmos abaixo de 0,25 (0,2 e 0,1) sugerem somar 250 kcal e 62 g", () => {
    expect(regra(baixas, [], "2026-12-15")).toEqual({
      tipo: "somar",
      kcal: 250,
      carboG: 62,
      pesagemBaseId: "2026-12-15",
    });
  });

  it("com uma pesagem só, ou um ritmo só, ainda não sugere nada", () => {
    expect(regra(baixas.slice(0, 1), [], "2026-12-15")).toBeNull();
    expect(regra(baixas.slice(0, 2), [], "2026-12-15")).toBeNull();
  });

  it("um ritmo baixo e o outro dentro do esperado não sugere", () => {
    const r = regra(
      [oficial("2026-12-01", 64.4), oficial("2026-12-08", 64.7), oficial("2026-12-15", 64.8)],
      [],
      "2026-12-15",
    );
    expect(r).toBeNull(); // 0,3 e depois 0,1
  });

  it("vale com intervalos irregulares: 9 e 13 dias, ambos abaixo de 0,25 por semana", () => {
    const r = regra(
      [oficial("2026-12-01", 64.4), oficial("2026-12-10", 64.5), oficial("2026-12-23", 64.7)],
      [],
      "2026-12-23",
    );
    expect(r?.tipo).toBe("somar");
  });

  it("ritmo exatamente no limiar baixo (0,25) não conta como abaixo", () => {
    const r = regra(
      [oficial("2026-12-01", 64), oficial("2026-12-08", 64.25), oficial("2026-12-15", 64.5)],
      [],
      "2026-12-15",
    );
    expect(r).toBeNull();
  });

  it("ritmo acima de 0,6 sugere tirar 200 kcal e 50 g, já na segunda pesagem", () => {
    const r = regra([oficial("2026-12-01", 64.4), oficial("2026-12-08", 65.1)], [], "2026-12-08");
    expect(r).toEqual({ tipo: "tirar", kcal: 200, carboG: 50, pesagemBaseId: "2026-12-08" });
  });

  it("ritmo exatamente 0,6 não sugere tirar", () => {
    const r = regra([oficial("2026-12-01", 64.4), oficial("2026-12-08", 65)], [], "2026-12-08");
    expect(r).toBeNull();
  });

  it("nunca sugere somar e tirar juntas: ritmos baixos seguidos de um alto só tiram", () => {
    const r = regra(
      [...baixas, oficial("2026-12-22", 65.5)], // 0,8 por semana depois de 0,2 e 0,1
      [],
      "2026-12-22",
    );
    expect(r?.tipo).toBe("tirar");
  });

  it("em qualquer combinação de ritmos a sugestão é uma só e bate com a regra", () => {
    const pesos = [63.5, 64, 64.1, 64.5, 65.3, 65.4, 65.9];
    for (const p1 of pesos) {
      for (const p2 of pesos) {
        const oficiais = [
          oficial("2026-12-01", 64),
          oficial("2026-12-08", p1),
          oficial("2026-12-15", p2),
        ];
        const [r1, r2] = ritmosSemanais(oficiais).map((x) => x.kgPorSemana);
        const r = regra(oficiais, [], "2026-12-15");
        if (r2 > 0.6) expect(r?.tipo).toBe("tirar");
        else if (r1 < 0.25 && r2 < 0.25) expect(r?.tipo).toBe("somar");
        else expect(r).toBeNull();
      }
    }
  });

  it("o peso da Hoje (não oficial) não conta para a regra", () => {
    const comHoje: Pesagem[] = [
      oficial("2026-12-01", 64.4),
      { data: "2026-12-05", pesoKg: 64.4, oficial: false },
      oficial("2026-12-08", 64.6),
      { data: "2026-12-12", pesoKg: 67, oficial: false },
    ];
    // Só duas oficiais: um ritmo. O 67 não oficial não vira "tirar".
    expect(regra(comHoje, [], "2026-12-12")).toBeNull();
    expect(regra([...comHoje, oficial("2026-12-15", 64.7)], [], "2026-12-15")?.tipo).toBe("somar");
  });

  it("pesagem com data depois de hoje não conta", () => {
    expect(regra(baixas, [], "2026-12-14")).toBeNull();
  });

  it("com sugestão pendente não sugere outra", () => {
    expect(regra(baixas, [pendente], "2026-12-15")).toBeNull();
  });

  describe("depois de aplicar ou dispensar", () => {
    // Decidido em 16/12 ao meio dia de São Paulo. As oficiais de antes não contam mais.
    const decisao = decidido("aplicado", "2026-12-16T15:00:00Z");
    const depois = [
      oficial("2026-12-17", 64.8),
      oficial("2026-12-22", 64.9),
      oficial("2026-12-29", 65),
    ];

    it("antes de 14 dias da decisão não sugere, mesmo com pesagens novas", () => {
      expect(regra([...baixas, ...depois], [decisao], "2026-12-29")).toBeNull(); // 13 dias
    });

    it("no 14º dia, com pesagens posteriores, volta a sugerir", () => {
      expect(regra([...baixas, ...depois], [decisao], "2026-12-30")?.tipo).toBe("somar");
    });

    it("dispensar tem a mesma espera que aplicar", () => {
      const dispensada = decidido("dispensado", "2026-12-16T15:00:00Z");
      expect(regra([...baixas, ...depois], [dispensada], "2026-12-29")).toBeNull();
      expect(regra([...baixas, ...depois], [dispensada], "2026-12-30")?.tipo).toBe("somar");
    });

    it("pesagens anteriores à decisão não contam, mesmo passados 14 dias", () => {
      // Só duas oficiais depois da decisão: um ritmo. As baixas de antes não completam a conta.
      const duas = [oficial("2026-12-22", 64.8), oficial("2026-12-29", 64.9)];
      expect(regra([...baixas, ...duas], [decisao], "2027-01-10")).toBeNull();
    });

    it("pesagem no próprio dia da decisão não é posterior", () => {
      const nodia = [
        oficial("2026-12-16", 64.8),
        oficial("2026-12-23", 64.9),
        oficial("2026-12-30", 65),
      ];
      // Só duas pesagens posteriores (23 e 30): um ritmo.
      expect(regra([...baixas, ...nodia], [decisao], "2026-12-30")).toBeNull();
    });

    it("decisão com instante inválido é ignorada, sem lançar erro", () => {
      const invalida = { ...decisao, decididoEm: new Date("não é data") };
      expect(Number.isNaN(invalida.decididoEm.getTime())).toBe(true);
      expect(() => regra(baixas, [invalida], "2026-12-15")).not.toThrow();
      // Sem decisão válida, a regra segue como se nunca tivesse havido ajuste.
      expect(regra(baixas, [invalida], "2026-12-15")?.tipo).toBe("somar");
    });

    it("data inválida na espera de 14 dias nega em vez de liberar", () => {
      // `hoje` ilegível: a diferença de dias é NaN e a sugestão não sai.
      expect(regra([...baixas, ...depois], [decisao], "lixo")).toBeNull();
      // Decisão sem instante e com data ilegível: idem.
      const semInstante = { ...decisao, decididoEm: null, data: "lixo" };
      expect(regra([...baixas, ...depois], [semInstante], "2026-12-30")).toBeNull();
    });

    it("a decisão inválida não esconde uma decisão válida mais antiga", () => {
      const invalida = { ...decisao, decididoEm: new Date(Number.NaN) };
      const valida = decidido("aplicado", "2026-12-16T15:00:00Z");
      expect(regra([...baixas, ...depois], [invalida, valida], "2026-12-29")).toBeNull();
      expect(regra([...baixas, ...depois], [invalida, valida], "2026-12-30")?.tipo).toBe("somar");
    });

    it("a decisão vale pelo dia de São Paulo: 23h30 do dia 16 em SP é dia 17 em UTC", () => {
      const tarde = decidido("aplicado", "2026-12-17T02:30:00Z");
      // Dia da decisão em SP: 16/12. A pesagem de 17/12 é posterior e hoje 30/12 fecha 14 dias.
      expect(regra([...baixas, ...depois], [tarde], "2026-12-30")?.tipo).toBe("somar");
      expect(regra([...baixas, ...depois], [tarde], "2026-12-29")).toBeNull();
    });

    it("vale a decisão mais recente quando há várias", () => {
      const antiga = decidido("dispensado", "2026-12-01T15:00:00Z");
      expect(regra([...baixas, ...depois], [antiga, decisao], "2026-12-29")).toBeNull();
      expect(regra([...baixas, ...depois], [decisao, antiga], "2026-12-30")?.tipo).toBe("somar");
    });

    it("tirar também espera 14 dias", () => {
      const subida = [oficial("2026-12-17", 64.8), oficial("2026-12-24", 65.6)];
      expect(regra([...baixas, ...subida], [decisao], "2026-12-24")).toBeNull();
      expect(regra([...baixas, ...subida], [decisao], "2026-12-30")?.tipo).toBe("tirar");
    });
  });

  it("respeita as kcal e os limiares gravados no perfil", () => {
    const r = avaliarRegraSemanal({
      oficiais: baixas,
      perfil: { limiarBaixo: 0.25, limiarAlto: 0.6, kcalSomar: 300, kcalTirar: 200 },
      ajustes: [],
      hoje: "2026-12-15",
    });
    expect(r).toMatchObject({ tipo: "somar", kcal: 300, carboG: 75 });
  });
});

describe("carboDoAjuste", () => {
  it("converte a 4 kcal por grama, para baixo", () => {
    expect(carboDoAjuste(250)).toBe(62);
    expect(carboDoAjuste(200)).toBe(50);
  });
});

describe("aplicarAjuste", () => {
  it("somar leva a meta de 2.243 para 2.493 e a de carboidrato de 278 para 340", () => {
    const novo = aplicarAjuste(
      { ajusteKcalAplicado: 0, ajusteCarboAplicado: 0 },
      { tipo: "somar", kcal: 250, carboG: 62 },
    );
    expect(novo).toEqual({ ajusteKcalAplicado: 250, ajusteCarboAplicado: 62 });
    expect(2243 + novo.ajusteKcalAplicado).toBe(2493);
    expect(278 + novo.ajusteCarboAplicado).toBe(340);
  });

  it("tirar desconta do que já foi aplicado", () => {
    const novo = aplicarAjuste(
      { ajusteKcalAplicado: 250, ajusteCarboAplicado: 62 },
      { tipo: "tirar", kcal: 200, carboG: 50 },
    );
    expect(novo).toEqual({ ajusteKcalAplicado: 50, ajusteCarboAplicado: 12 });
  });
});

describe("metaAtiva", () => {
  const p = { meta1Kg: 68, meta1Data: "2027-01-31", meta2Kg: 72 };

  it("começa na Meta 1", () => {
    expect(metaAtiva(p, 64.5, "2026-12-02")).toEqual({
      meta: 1,
      alvoKg: 68,
      dataAlvo: "2027-01-31",
    });
  });

  it("passa para a Meta 2 ao bater 68 kg, antes do prazo", () => {
    expect(metaAtiva(p, 68, "2027-01-20")).toEqual({ meta: 2, alvoKg: 72, dataAlvo: null });
    expect(metaAtiva(p, 67.9, "2027-01-20").meta).toBe(1);
  });

  it("passa para a Meta 2 depois de 31/01/2027, mesmo abaixo de 68 kg", () => {
    expect(metaAtiva(p, 66, "2027-01-31").meta).toBe(1);
    expect(metaAtiva(p, 66, "2027-02-01").meta).toBe(2);
  });

  it("sem pesagem só a data decide", () => {
    expect(metaAtiva(p, null, "2027-01-20").meta).toBe(1);
    expect(metaAtiva(p, null, "2027-03-01").meta).toBe(2);
  });
});

describe("dataEstimada", () => {
  it("projeta o ritmo recente até o alvo: 8 kg a 0,25 por semana são 224 dias", () => {
    expect(dataEstimada(64, 72, 0.25, "2026-12-01")).toEqual({ data: "2027-07-13", dias: 224 });
  });

  it("arredonda para cima, nunca promete um dia antes", () => {
    // 1 kg a 0,3 por semana: 23,33 dias.
    expect(dataEstimada(71, 72, 0.3, "2026-12-01")).toEqual({ data: "2026-12-25", dias: 24 });
  });

  it("sem ritmo positivo não há estimativa", () => {
    expect(dataEstimada(64, 72, null, "2026-12-01")).toBeNull();
    expect(dataEstimada(64, 72, 0, "2026-12-01")).toBeNull();
    expect(dataEstimada(64, 72, -0.2, "2026-12-01")).toBeNull();
    expect(dataEstimada(64, 72, Number.NaN, "2026-12-01")).toBeNull();
  });

  it("ritmo quase zero não gera data absurda nem 'NaN-NaN-NaN'", () => {
    expect(dataEstimada(64, 72, 1e-6, "2026-12-01")).toBeNull();
    expect(dataEstimada(64, 72, Number.MIN_VALUE, "2026-12-01")).toBeNull();
  });

  it("estimativa de até 3.650 dias vale; acima disso, não", () => {
    // 1 kg a 0,002 por semana: 3.500 dias. A 0,0019: 3.685 dias.
    expect(dataEstimada(71, 72, 0.002, "2026-12-01")?.dias).toBe(3500);
    expect(dataEstimada(71, 72, 0.0019, "2026-12-01")).toBeNull();
  });

  it("peso não finito não gera estimativa", () => {
    expect(dataEstimada(Number.NaN, 72, 0.25, "2026-12-01")).toBeNull();
    expect(dataEstimada(-Infinity, 72, 0.25, "2026-12-01")).toBeNull();
  });

  it("já no alvo ou acima devolve hoje, com ou sem ritmo", () => {
    expect(dataEstimada(72, 72, null, "2026-12-01")).toEqual({ data: "2026-12-01", dias: 0 });
    expect(dataEstimada(73, 72, 0.2, "2026-12-01")).toEqual({ data: "2026-12-01", dias: 0 });
  });
});

describe("faixaPlanejadaMeta2", () => {
  it("vai de 20 a 24 semanas depois da Meta 1", () => {
    expect(faixaPlanejadaMeta2("2027-01-31")).toEqual({ de: "2027-06-20", ate: "2027-07-18" });
  });
});
