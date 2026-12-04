import { expect, test, type CDPSession } from "@playwright/test";

// O Chromium cortava o horário do `input type=time` em "06:" quando o campo era estreito e o
// ícone do seletor tomava o espaço. O campo é de usuário-agente (shadow DOM fechado), então o teste
// lê as caixas dos campos internos pelo protocolo do Chromium e exige que hora e minuto caibam
// na área visível do editor e dentro do input.
type No = { nodeId: number; attributes?: string[]; children?: No[]; shadowRoots?: No[] };

function achar(no: No, pseudo: string): No | undefined {
  const i = no.attributes?.indexOf("pseudo") ?? -1;
  if (i >= 0 && no.attributes![i + 1] === pseudo) return no;
  for (const filho of [...(no.children ?? []), ...(no.shadowRoots ?? [])]) {
    const r = achar(filho, pseudo);
    if (r) return r;
  }
  return undefined;
}

async function caixa(cdp: CDPSession, nodeId: number) {
  const { model } = await cdp.send("DOM.getBoxModel", { nodeId });
  const xs = model.content.filter((_, i) => i % 2 === 0);
  return { esquerda: Math.min(...xs), direita: Math.max(...xs) };
}

for (const largura of [390, 768, 1440]) {
  test(`Lembretes: o horário editável aparece inteiro em ${largura} px`, async ({
    page,
    browserName,
  }) => {
    // O corte era do editor de horário do Chromium; o iPhone usa o seletor do sistema, e a sessão
    // CDP que mede o shadow DOM só existe no Chromium.
    test.skip(browserName !== "chromium", "corte e medição só existem no Chromium");
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto("/lembretes");
    const campo = page.locator('input[type="time"][aria-label^="Horário:"]').first();
    await expect(campo).toBeVisible();
    await expect(campo).toHaveValue(/^\d{2}:\d{2}$/);
    await campo.evaluate((el) => el.setAttribute("data-medir", "1"));

    const cdp = await page.context().newCDPSession(page);
    const { root } = await cdp.send("DOM.getDocument", { depth: -1, pierce: true });
    const { nodeId } = await cdp.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: "[data-medir]",
    });
    const { node } = await cdp.send("DOM.describeNode", { nodeId, depth: -1, pierce: true });
    const minuto = achar(node as unknown as No, "-webkit-datetime-edit-minute-field");
    expect(minuto, "campo do minuto no shadow DOM").toBeDefined();

    const input = await caixa(cdp, nodeId);
    const fim = await caixa(cdp, minuto!.nodeId);
    expect(fim.direita - fim.esquerda).toBeGreaterThan(8);
    expect(fim.direita).toBeLessThanOrEqual(input.direita + 0.5);

    // Os campos (hora : minuto) têm de caber na área visível do editor. Com o ícone do seletor
    // ocupando o fim do campo, a área encolhia e o minuto ficava para fora ("06:").
    const area = achar(node as unknown as No, "-webkit-datetime-edit");
    const campos = achar(node as unknown as No, "-webkit-datetime-edit-fields-wrapper");
    expect(area && campos, "editor e campos no shadow DOM").toBeTruthy();
    const visivel = await caixa(cdp, area!.nodeId);
    const todos = await caixa(cdp, campos!.nodeId);
    expect(todos.direita).toBeLessThanOrEqual(visivel.direita + 0.5);
  });
}
