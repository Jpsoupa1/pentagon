import { describe, expect, it } from "vitest";
import type { MedidaApi } from "../meta-api";
import { resumoDasMedidas, textoDaDiferenca } from "./medidas";

const m = (data: string, parcial: Partial<MedidaApi>): MedidaApi => ({
  id: data,
  data,
  braco_cm: null,
  peito_cm: null,
  cintura_cm: null,
  coxa_cm: null,
  ...parcial,
});

describe("resumoDasMedidas", () => {
  it("sem medidas, nada atual e nenhuma diferença", () => {
    const r = resumoDasMedidas([]);
    expect(r.map((x) => [x.rotulo, x.atual, x.diferenca])).toEqual([
      ["Braço", null, null],
      ["Peito", null, null],
      ["Cintura", null, null],
      ["Coxa", null, null],
    ]);
  });

  it("uma medição só dá o valor sem diferença", () => {
    const r = resumoDasMedidas([m("2026-12-01", { braco_cm: 35 })]);
    expect(r[0]).toMatchObject({ atual: 35, diferenca: null });
  });

  it("a diferença é para a medida anterior daquela parte, mesmo que o dia anterior não a tenha", () => {
    const r = resumoDasMedidas([
      m("2026-12-01", { braco_cm: 35, cintura_cm: 80 }),
      m("2026-12-08", { cintura_cm: 79.5 }),
      m("2026-12-15", { braco_cm: 36.2 }),
    ]);
    expect(r.find((x) => x.chave === "braco_cm")).toMatchObject({ atual: 36.2, diferenca: 1.2 });
    expect(r.find((x) => x.chave === "cintura_cm")).toMatchObject({ atual: 79.5, diferenca: -0.5 });
  });

  it("não depende da ordem em que as medidas chegam", () => {
    const r = resumoDasMedidas([
      m("2026-12-15", { braco_cm: 36 }),
      m("2026-12-01", { braco_cm: 35 }),
    ]);
    expect(r[0]).toMatchObject({ atual: 36, diferenca: 1 });
  });
});

describe("textoDaDiferenca", () => {
  it("mostra o sinal, a vírgula e a unidade", () => {
    expect(textoDaDiferenca(1.5)).toBe("+1,5 cm");
    expect(textoDaDiferenca(-0.5)).toBe("−0,5 cm");
    expect(textoDaDiferenca(2)).toBe("+2 cm");
    expect(textoDaDiferenca(0)).toBe("igual");
  });
});
