// Destino de redirecionamento após o login: só caminho interno. Navegadores tratam "\" como "/",
// então "/\evil.com" equivale a "//evil.com"; barras invertidas e caracteres de controle caem em "/".
export function destinoSeguro(v: unknown): string {
  if (typeof v !== "string") return "/";
  if (!v.startsWith("/") || v.startsWith("//")) return "/";
  if (/[\\\u0000-\u001f\u007f]/.test(v)) return "/";
  return v;
}
