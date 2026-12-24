// Co se na prvku skupiny změnilo, ale není to změna obsahu (nepřenáší se do ostatních instancí): číslo nábytku
// a přečíslování vršku „podlaží + N“ po vložení nebo smazání podlaží – každá instance má svoje podlaží.
import type { Model } from '../model/types.ts';

type Rec = Record<string, unknown>;
const rec = (x: unknown): Rec | null => (x && typeof x === 'object' ? (x as Rec) : null);

/** Shodné záznamy až na pole `skip`. */
function sameBut(a: Rec, b: Rec, skip: readonly string[]): boolean {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => skip.includes(k) || a[k] === b[k]);
}

/** Stejný prvek až na číslo nábytku: číslo patří kusu, ne obsahu skupiny (přečíslování instance nemění). */
function sameButMark(a: Rec, b: Rec): boolean {
  return a.category === 'furniture' && sameBut(a, b, ['mark', 'manualMark']);
}

/** Vršek téhož druhu „podlaží + N“ se stejným odsazením. */
const renumbered = (a: unknown, b: unknown): boolean => {
  const [x, y] = [rec(a), rec(b)];
  return !!x && !!y && x.kind === 'storey' && y.kind === 'storey' && sameBut(x, y, ['storeys']);
};

/** Stejný prvek až na počet podlaží ve vršku (stěna, schodiště v `height.top`, místnost v `top`). */
function sameButStoreys(a: Rec, b: Rec): boolean {
  if (!sameBut(a, b, ['height', 'top'])) return false;
  const [h, k] = [rec(a.height), rec(b.height)];
  const height =
    a.height === b.height ||
    (!!h && !!k && sameBut(h, k, ['top']) && (h.top === k.top || renumbered(h.top, k.top)));
  return height && (a.top === b.top || renumbered(a.top, b.top));
}

/** Je prvek z hlediska obsahu skupiny stejný před příkazem i po něm? */
export function sameContent(before: Model, after: Model, a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const [x, y] = [rec(a), rec(b)];
  if (!x || !y) return false;
  // Navázaný přepočet umí vrátit nový záznam se stejnými údaji (zábradlí na posunutém schodišti, RD-78).
  if (JSON.stringify(x) === JSON.stringify(y)) return true;
  return sameButMark(x, y) || (before.storeys !== after.storeys && sameButStoreys(x, y));
}
