// Vydané pracovní verze (docs/postup-ci-prepinace.md 8) – jediné místo s číslem formátu vydání. Prázdný seznam =
// vývojová fáze, převody se nevynucují. Od vydání 1 musí každá další verze otevřít soubory všech vydání beze
// ztráty (tools/vydani-prevody.test.mjs, vzory tools/vzory/vydani-<číslo>/). Seznam doplňuje `npm run vydani`.

export interface Release {
  readonly number: number;
  /** Den vydání (RRRR-MM-DD). */
  readonly date: string;
  /** Formát projektu (SCHEMA_VERSION) a balíčku zobrazení (DISPLAY_SCHEMA_VERSION) ve vydání. */
  readonly schema: number;
  readonly display: number;
}

/** Od nejstaršího vydání. */
// prettier-ignore
export const RELEASES: readonly Release[] = [
  { number: 1, date: '2026-12-28', schema: 187, display: 18 },
  { number: 2, date: '2026-12-29', schema: 195, display: 18 },
  { number: 3, date: '2026-12-30', schema: 196, display: 18 },
  { number: 4, date: '2026-12-31', schema: 200, display: 18 },
  { number: 5, date: '2027-01-01', schema: 203, display: 18 },
  { number: 6, date: '2027-01-01', schema: 210, display: 19 },
  { number: 7, date: '2027-01-02', schema: 212, display: 19 },
];

/** Označení pracovní verze v programu: „Pracovní verze 1 · 30. 12. 2026“. */
export function releaseLabel(releases: readonly Release[] = RELEASES): string {
  const last = releases.at(-1);
  if (!last) return 'Pracovní verze (nevydaná)';
  const [y, m, d] = last.date.split('-').map(Number);
  return `Pracovní verze ${last.number} · ${d}. ${m}. ${y}`;
}
