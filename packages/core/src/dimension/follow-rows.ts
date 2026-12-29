// Řada zarovnaných kót zůstane po příkazu řadou (zkušební stavby 1-9, pravidla-interakce / kóty 4). Kóty řady měří
// odsazení každá od konce svého líce; po změně tloušťky stěny se vnitřní líce zkrátí, vnější stojí a řada by se
// rozpadla do schodů. Co před příkazem leželo v jedné čáře, v ní leží i po něm: řadu vede kóta kotvená nejblíž čáře,
// tedy u líce, před kterým řada stojí.
import { dot } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putDimensions } from '../model/update.ts';
import { dimensionLine, withLineThrough } from './align.ts';
import type { LinearDimension } from './types.ts';

/** Stejná čára (mm). */
const SAME = 0.5;
/** Části modelu, které kótovaná místa neposouvají. */
const PLAIN: ReadonlySet<string> = new Set(['dimensions', 'views', 'display', 'sheets', 'sections']);

const moved = (b: Model, a: Model): boolean =>
  (Object.keys(a) as (keyof Model)[]).some((k) => !PLAIN.has(k) && a[k] !== b[k]);

/** Přímé kóty řad, které příkaz sám neupravil (klíč = skupina zarovnání). */
function rows(b: Model, a: Model): Map<Id, LinearDimension[]> {
  const out = new Map<Id, LinearDimension[]>();
  for (const d of Object.values(a.dimensions)) {
    if (d.kind !== 'linear' || d.arc || !d.alignGroupId || b.dimensions[d.id] !== d) continue;
    out.set(d.alignGroupId, [...(out.get(d.alignGroupId) ?? []), d]);
  }
  return out;
}

/** Leží kóty v jedné čáře? Kóta, kterou nejde změřit, se nepočítá. */
function inLine(m: Model, list: readonly LinearDimension[]): boolean {
  const lines = list.flatMap((d) => dimensionLine(m, d) ?? []);
  const [first] = lines;
  return !first || lines.every((l) => Math.abs(dot(l.start, first.normal) - first.c) <= SAME);
}

export function followDimRows(before: Model, after: Model): Model {
  if (!moved(before, after)) return after;
  const fixed = [...rows(before, after).values()].flatMap((list) => {
    if (list.length < 2 || inLine(after, list) || !inLine(before, list)) return [];
    const ok = list.filter((d) => dimensionLine(after, d));
    const lead = ok.reduce((p, q) => (Math.abs(q.offset) < Math.abs(p.offset) ? q : p));
    const at = dimensionLine(after, lead)?.start;
    return at ? ok.map((d) => withLineThrough(after, d, at)) : [];
  });
  return fixed.length ? putDimensions(after, fixed) : after;
}
