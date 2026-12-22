// Varianta soklu „mezi krajní boky“ (navrh-nozky 6.1): krajní boky, které stojí na podlaze, jdou až do líce a
// lišta je na ně zevnitř doražená; vratku nahradí sám bok. Bok, který k podlaze nejde, lištu nezkrátí.
import { boardBox, boxIn, cabinetFrame, type CabinetFrame } from '../cabinet/frame.ts';
import { uncutBoard } from '../cabinet/plinth-cut.ts';
import { isFront } from '../cabinet/roles.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import type { Run } from './edge-runs.ts';
import { plinthGap } from './plinth-gap.ts';
import { across, reach, type Rect, type Side } from './row-sides.ts';
import { rectIn } from './rows.ts';

const TOL = 0.5;

/** Nejkrajnější bok kusů na straně `d` v soustavě dílu, stojí-li na podlaze; jinak null. */
export function floorSide(m: Model, f: CabinetFrame, cabs: readonly Cabinet[], d: Side): Rect | null {
  const low = cabs.filter((c) => c.elevation < 1 && !plinthGap(m, c));
  const far = (c: Cabinet) => reach(rectIn(m, f, c), d);
  const last = low.reduce<Cabinet | null>((p, c) => (p && far(p) >= far(c) ? p : c), null);
  if (!last) return null;
  const from = cabinetFrame(m, last);
  const sides = last.boards.map(uncutBoard).flatMap((b) => {
    if (b.orientation !== 'side' || isFront(b)) return [];
    const k = boxIn(from, f, boardBox(b));
    return [{ x0: k.x, x1: k.x + k.dx, y0: k.y, y1: k.y + k.dy, z: last.elevation + b.z }];
  });
  const out = sides.reduce<(typeof sides)[number] | null>(
    (p, s) => (p && reach(p, d) >= reach(s, d) ? p : s),
    null,
  );
  return out && out.z < 1 ? out : null;
}

/** Leží bok v místě vratky s lícem `inset` za koncem řady, nebo před ní? */
export const replacesReturn = (side: Rect | null, row: Rect, d: Side, inset: number, thickness: number) =>
  !!side && reach(side, d) > reach(row, d) - inset - thickness + TOL;

/** Lišta podél čela nebo zad zkrácená na vnitřní líce krajních boků; konce s pokosem zůstanou. */
export function betweenSides(m: Model, f: CabinetFrame, r: Run, cabs: readonly Cabinet[]): Run | null {
  const flat = r.out % 2 === 0;
  const own = cabs.filter((c) => {
    const [a, b] = across(rectIn(m, f, c), r.out);
    return Math.min(b, r.to) - Math.max(a, r.from) > 1;
  });
  const back = r.out === 1 || r.out === 2 ? r.face - r.thickness : r.face;
  /** Vnitřní líc krajního boku na straně `d`, když bok lištu protíná. */
  const inner = (d: Side): number | null => {
    const s = floorSide(m, f, own, d);
    if (!s) return null;
    const [a, b] = flat ? [s.y0, s.y1] : [s.x0, s.x1];
    if (Math.min(b, back + r.thickness) - Math.max(a, back) <= TOL) return null;
    if (flat) return d === 3 ? s.x1 : s.x0;
    return d === 0 ? s.y1 : s.y0;
  };
  const lo = r.miter.start ? null : inner(flat ? 3 : 0);
  const hi = r.miter.end ? null : inner(flat ? 1 : 2);
  const [from, to] = [Math.max(r.from, lo ?? -Infinity), Math.min(r.to, hi ?? Infinity)];
  return to - from > 1 ? { ...r, from, to } : null;
}
