// Destino de redirecionamento após o login: só caminho interno. A URL é normalizada pelo mesmo
// parser do navegador (resolve "\", "/./", "/../" e tabulações), e só passa o que continua na
// mesma origem e não vira protocolo relativo ("//host") depois de normalizado.
const BASE = "http://pentagon.invalid";

export function destinoSeguro(v: unknown): string {
  if (typeof v !== "string" || v.length > 2048 || !v.startsWith("/")) return "/";
  // O parser descartaria quebras de linha em silêncio; melhor recusar a adivinhar o que era.
  if (/[\u0000-\u001f\u007f]/.test(v)) return "/";
  let url: URL;
  try {
    url = new URL(v, BASE);
  } catch {
    return "/";
  }
  if (url.origin !== BASE || url.pathname.startsWith("//")) return "/";
  return url.pathname + url.search + url.hash;
}
