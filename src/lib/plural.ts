/** Singular só para 1; 0 e os demais usam o plural ("0 abertos", "1 aberto", "2 abertos"). */
export function pluralizar(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}
