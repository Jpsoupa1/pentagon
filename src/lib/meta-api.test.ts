import { describe, expect, it } from "vitest";
import { lembreteMetaSchema } from "./meta-api";

describe("lembreteMetaSchema", () => {
  const ID = "6f1c2b0e-3b57-4c0e-9a55-1f2a3b4c5d6e";

  it("aceita liga/desliga e horário válidos", () => {
    expect(lembreteMetaSchema.safeParse({ alvo: "pesagem", horario: "06:45" }).success).toBe(true);
    expect(lembreteMetaSchema.safeParse({ alvo: "creatina", ativo: false }).success).toBe(true);
    expect(
      lembreteMetaSchema.safeParse({ alvo: "refeicao", id: ID, ativo: true, horario: "12:30" })
        .success,
    ).toBe(true);
    expect(lembreteMetaSchema.safeParse({ alvo: "treino", letra: "B", ativo: false }).success).toBe(
      true,
    );
  });

  it.each([
    ["horário fora de HH:MM", { alvo: "pesagem", horario: "25:00" }],
    ["horário sem zero", { alvo: "pesagem", horario: "6:30" }],
    ["sem nenhuma mudança", { alvo: "creatina" }],
    ["alvo desconhecido", { alvo: "agua", ativo: true }],
    ["refeição sem id válido", { alvo: "refeicao", id: "x", ativo: true }],
    ["treino com letra fora do conjunto", { alvo: "treino", letra: "Z", ativo: true }],
    ["treino sem liga/desliga", { alvo: "treino", letra: "A" }],
  ])("recusa %s", (_nome, corpo) => {
    expect(lembreteMetaSchema.safeParse(corpo).success).toBe(false);
  });
});
