// Společné řady kót sestavy (fronta-nalezu VK2712-1) – jen čísla, bez modelu: hrany kusů se skládají do řad tak, aby se
// v jedné řadě nepletla dvě různá dělení, sousední kusy na sebe navázaly a stejná míra byla ve výkresu jednou.
import type { Id } from '../ids/index.ts';

/** Hrany jednoho kusu ve směru řady (celé mm, seřazené). */
export interface Stretch {
  readonly id: Id;
  /** Klíč úseků kusu; `keyOf(i)` = i-tý úsek. */
  readonly keyOf: (i: number) => string;
  readonly stops: readonly number[];
  /** Deska nebo společný díl: jen doplní konce, které žádný kus nepřekrývá. */
  readonly loose?: boolean;
  /** Jen úseky, které jsou celé čelo; spáry mezi nimi se nekótují. */
  readonly only?: readonly (readonly [number, number])[];
}

/** Úsek společné řady: čí je a pod jakým klíčem se maže. */
export interface Segment {
  readonly a: number;
  readonly b: number;
  readonly id: Id;
  readonly key: string;
  readonly text: string | null;
}

/** Hrany blíž než tohle jsou táž hrana (zaokrouhlení na celé mm). */
const SAME = 1;
const near = (a: number, b: number) => Math.abs(a - b) <= SAME;
const lo = (s: Stretch) => s.stops[0] as number;
const hi = (s: Stretch) => s.stops.at(-1) as number;

/** Různé hodnoty v celých mm, seřazené; hodnoty do 1 mm od sebe jsou jedna hrana. */
export function edges(vs: readonly number[]): number[] {
  const all = vs.map(Math.round).sort((x, y) => x - y);
  return all.reduce<number[]>((out, x) => {
    const last = out.at(-1);
    return last !== undefined && near(x, last) ? out : [...out, x];
  }, []);
}

const apart = (p: Stretch, q: Stretch) => hi(p) <= lo(q) + SAME || hi(q) <= lo(p) + SAME;
const within = (p: Stretch, q: Stretch) => p.stops.every((x) => q.stops.some((y) => near(x, y)));
/** Smějí být v jedné řadě: stojí vedle sebe, nebo má jeden všechny hrany druhého (čela jen úplně stejná). */
const fits = (p: Stretch, q: Stretch) =>
  apart(p, q) || (p.only || q.only ? within(p, q) && within(q, p) : within(p, q) || within(q, p));

/** Rozdělí kusy do co nejmenšího počtu řad, v pořadí, ve kterém přišly. */
export function rowsOf(list: readonly Stretch[]): Stretch[][] {
  const rows: Stretch[][] = [];
  for (const s of list) {
    const row = rows.find((r) => r.every((o) => fits(o, s)));
    if (row) row.push(s);
    else rows.push([s]);
  }
  return rows;
}

/** Klíč mezery mezi dvěma kusy: nezávisí na pořadí ani na tom, z které strany se díváme. */
const gapKey = (name: string, refs: readonly Id[]) => `${name}~${[...refs].sort().join('~')}/0`;

/** Úseky jedné řady; `loose` = desky a společné díly, `name` = název řady v klíči mezer, `lead` = první kus sestavy. */
export function segmentsOf(
  row: readonly Stretch[],
  loose: readonly Stretch[],
  name: string,
  lead: Id,
): Segment[] {
  if (row.some((s) => s.only)) return row.flatMap(ownSegments);
  const inside = (x: number) => row.some((s) => x > lo(s) + SAME && x < hi(s) - SAME);
  const all = edges(
    [...row, ...loose].flatMap((s) => (s.loose ? s.stops.filter((x) => !inside(x)) : s.stops)),
  );
  return all.slice(1).map((b, i) => {
    const a = all[i] as number;
    for (const s of row) {
      const k = s.stops.findIndex((x, n) => near(x, a) && near(s.stops[n + 1] ?? NaN, b));
      if (k >= 0) return { a, b, id: s.id, key: s.keyOf(k), text: null };
    }
    const at = (x: number) => [...row, ...loose].find((s) => near(lo(s), x) || near(hi(s), x))?.id;
    const refs = [at(a), at(b)].filter((x): x is Id => !!x);
    const owner = row.find((s) => refs.includes(s.id))?.id ?? lead;
    return { a, b, id: owner, key: gapKey(name, refs), text: null };
  });
}

const ownSegments = (s: Stretch): Segment[] =>
  (s.only ?? []).map(([a, b], i) => ({ a, b, id: s.id, key: s.keyOf(i), text: null }));

/** Boky sousedů stojící těsně u sebe: jeden úsek „2×18“ místo dvou čísel na sobě. */
export function pairSides(segs: readonly Segment[], row: readonly Stretch[], name: string): Segment[] {
  const parts = new Map(row.map((s) => [s.id, s.stops.length]));
  const out: Segment[] = [];
  for (const s of segs) {
    const p = out.at(-1);
    const t = s.b - s.a;
    const pair =
      p && p.id !== s.id && !p.text && p.b === s.a && t === p.b - p.a && [p, s].every((x) => (parts.get(x.id) ?? 0) > 2); // prettier-ignore
    if (!pair) out.push(s);
    else out[out.length - 1] = { ...p, b: s.b, key: gapKey(name, [p.id, s.id]), text: `2×${t}` };
  }
  return out;
}

export const sameSpan = (p: Segment, q: Segment): boolean => near(p.a, q.a) && near(p.b, q.b);
