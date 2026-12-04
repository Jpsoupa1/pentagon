/** Até duas letras para o avatar: primeira e última palavra do nome (ou o começo do e-mail). */
export function iniciais(nome: string): string {
  const base = nome.includes("@") ? nome.split("@")[0] : nome;
  const palavras = base.split(/[\s._-]+/).filter(Boolean);
  if (palavras.length === 0) return "?";
  const letras =
    palavras.length === 1
      ? Array.from(palavras[0]).slice(0, 2)
      : [Array.from(palavras[0])[0], Array.from(palavras[palavras.length - 1])[0]];
  return letras.join("").toLocaleUpperCase("pt-BR");
}
