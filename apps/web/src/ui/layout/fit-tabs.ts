// Šířky záložek v liště přes celé okno (revize rozhraní R2, schválená maketa, algoritmus fitTabs): vejdou-li se
// všechny, mají celé názvy (nejvýš `cap`). Jinak se zužují nejníž na `min`, aktivní nikdy; co se nevejde ani
// tak, odchází od konce do nabídky „+N ▾“ – aktivní záložka zůstane vždy vidět. Čistý výpočet bez DOM.

export interface TabFit {
  /** Indexy ukázaných záložek v původním pořadí. */
  readonly shown: readonly number[];
  /** Šířka každé ukázané záložky (stejné pořadí jako `shown`). */
  readonly widths: readonly number[];
}

export interface TabFitInput {
  /** Přirozená šířka záložky (celý název + ikona + ×). */
  readonly natural: readonly number[];
  /** Index aktivní záložky (−1 = žádná). */
  readonly active: number;
  /** Místo pro záložky. */
  readonly avail: number;
  /** Nejmenší šířka zúžené záložky (10,5 rem). */
  readonly min: number;
  /** Největší šířka záložky (dlouhý název se zkrátí „…“). */
  readonly cap: number;
  /** Mezera mezi záložkami. */
  readonly gap: number;
}

export function fitTabs(p: TabFitInput): TabFit {
  const nat = (i: number) => Math.min(p.natural[i] ?? 0, p.cap);
  const width = (i: number, cap: number) => (i === p.active ? nat(i) : Math.min(nat(i), cap));
  const sum = (list: readonly number[], cap: number) => list.reduce((n, i) => n + width(i, cap) + p.gap, 0);
  const shown = p.natural.map((_, i) => i);
  while (shown.length > 1 && sum(shown, p.min) > p.avail) {
    const last = shown.length - 1;
    shown.splice(shown[last] === p.active ? last - 1 : last, 1);
  }
  let cap = p.cap;
  while (cap > p.min && sum(shown, cap) > p.avail) cap = Math.max(p.min, cap - 2);
  return { shown, widths: shown.map((i) => width(i, cap)) };
}

/**
 * Rozdělí šířku lišty mezi okna: okno, kterému stačí méně než rovný díl (např. 3D s jednou záložkou),
 * dostane jen svou potřebu, zbytek se rovným dílem dělí mezi ostatní.
 */
export function shareWidths(needs: readonly number[], total: number): number[] {
  const out = needs.map(() => 0);
  let open = needs.map((_, i) => i);
  let left = total;
  for (;;) {
    const each = left / Math.max(1, open.length);
    const small = open.filter((i) => (needs[i] ?? 0) <= each);
    if (small.length === 0 || small.length === open.length) {
      for (const i of open) out[i] = small.length === open.length ? (needs[i] ?? 0) : each;
      return out;
    }
    for (const i of small) {
      out[i] = needs[i] ?? 0;
      left -= out[i];
    }
    open = open.filter((i) => !small.includes(i));
  }
}

export interface StripGroup {
  readonly natural: readonly number[];
  readonly active: number;
}

/**
 * Místo pro každé okno v liště: šířku dostává záložka, ne okno (připomínka uživatele k R2, snímek 11).
 * Jeden společný strop pro všechny záložky všech oken – zkracují se nejdřív nejdelší názvy, krátký se
 * nezkrátí, dokud je jinde rezerva. Nevejde-li se ani na nejmenší šířku, dělí se lišta mezi okna
 * (shareWidths) a co přebývá, jde do „+N“.
 */
export function stripShares(
  groups: readonly StripGroup[],
  p: { total: number; min: number; cap: number; gap: number },
): number[] {
  const width = (g: StripGroup, i: number, cap: number) => {
    const n = Math.min(g.natural[i] ?? 0, p.cap);
    return i === g.active ? n : Math.min(n, cap);
  };
  const sums = (cap: number) =>
    groups.map((g) => g.natural.reduce((a, _, i) => a + width(g, i, cap) + p.gap, 0));
  const total = (cap: number) => sums(cap).reduce((a, b) => a + b, 0);
  let cap = p.cap;
  while (cap > p.min && total(cap) > p.total) cap = Math.max(p.min, cap - 2);
  return total(cap) <= p.total ? sums(cap) : shareWidths(sums(p.cap), p.total);
}
