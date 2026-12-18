// Slovník druhů oblastí listu (navrh-pdf-podklad 4.4, PM2): druh oblasti se odhadne z kořene slova v titulku.
// Slovník jsou data – nový druh výkresu nebo jazyk = nový kořen, ne nový kód.

export type RefRegionKind = 'plan' | 'elevation' | 'section' | 'detail' | 'legend' | 'title' | 'unknown';

/** Kořeny slov titulku podle druhu oblasti, v pořadí přednosti (bez diakritiky, malými písmeny). */
export const REF_REGION_WORDS: readonly {
  readonly kind: RefRegionKind;
  readonly roots: readonly string[];
}[] = [
  { kind: 'plan', roots: ['pudorys', 'plan'] },
  { kind: 'elevation', roots: ['pohled', 'elevation', 'view'] },
  { kind: 'section', roots: ['rez', 'section'] },
  { kind: 'detail', roots: ['detail'] },
  {
    kind: 'legend',
    roots: ['legend', 'vysvetliv', 'specifik', 'tabulk', 'seznam', 'vypis', 'schedule', 'poznamk', 'notes'],
  },
  { kind: 'title', roots: ['razitk', 'investor', 'zakazk', 'vypracoval'] },
];

/** Text bez diakritiky malými písmeny. */
export const plainText = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Druh oblasti podle textu; null = text žádný kořen nemá. */
export const kindOfText = (s: string): RefRegionKind | null =>
  REF_REGION_WORDS.find((k) => k.roots.some((r) => plainText(s).includes(r)))?.kind ?? null;

/** Značka pohledu, řezu nebo dílu: „01“, „A“, „3b“ (krátký kód bez mezer). */
export const isMarkText = (s: string): boolean => /^(?:[A-Z]{1,2}|[A-Z]?\d{1,3}[a-z]?)$/.test(s.trim());

/** Číselný kód titulku nebo značky („POHLED 01“ → „01“, „ŘEZ A-A“ → „A“). */
export function markCode(s: string): string | null {
  const m = /(?:^|[\s-])([A-Z]?\d{1,3}[a-z]?|[A-Z]{1,2})(?:\s*-\s*\1)?\s*$/.exec(s.trim());
  return m?.[1] ?? null;
}
