import { describe, expect, it } from "vitest";
import { VIEWPORT } from "./viewport";

describe("VIEWPORT do PWA", () => {
  it("trava a escala em 1 e proíbe o zoom", () => {
    expect(VIEWPORT.initialScale).toBe(1);
    expect(VIEWPORT.maximumScale).toBe(1);
    expect(VIEWPORT.userScalable).toBe(false);
  });

  it("mantém a tela cheia sob o entalhe e a cor da barra do sistema", () => {
    expect(VIEWPORT.viewportFit).toBe("cover");
    expect(VIEWPORT.themeColor).toHaveLength(2);
  });
});
