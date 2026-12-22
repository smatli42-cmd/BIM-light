// Hledání mezi klíči měr (data-k řádku pole, data-d dílu v obrázku) – čisté funkce kostry Editoru typů.
export const tokens = (k: string | null | undefined): string[] => (k ?? '').split(' ').filter(Boolean);

/**
 * Který z kandidátů patří dílu s klíči `d`: přesnější klíč je poslední („revin revinw“ → nejdřív revinw),
 * proto se zkouší od konce. Vrací pořadí kandidáta, nebo −1.
 */
export function bestMatch(d: string, candidates: readonly string[]): number {
  for (const key of tokens(d).reverse()) {
    const i = candidates.findIndex((k) => tokens(k).includes(key));
    if (i >= 0) return i;
  }
  return -1;
}

/** Jména bez háčků a velkých písmen („Štulp“ → „stulp“) pro hledání v seznamu. */
export const plain = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Odpovídá text hledání? Každé slovo dotazu musí být v textu. */
export const found = (text: string, query: string): boolean => {
  const t = plain(text);
  return plain(query)
    .split(/\s+/)
    .every((w) => t.includes(w));
};

/** „1 kus“, „3 kusy“, „6 kusů“. */
export const pieces = (n: number): string => `${n} ${n === 1 ? 'kus' : n > 1 && n < 5 ? 'kusy' : 'kusů'}`;
