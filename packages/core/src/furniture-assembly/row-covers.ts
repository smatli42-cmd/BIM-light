// Vodorovné desky přes řady sestavy (krycí deska, sedák): každá řada má obdélník s přesahem vpředu, v rohu
// deska patří dřívější řadě a další se k ní přiloží; dvě řady ostrůvku stejné délky dostanou jednu desku.
import { across, opposite, reach, withReach, type Rect } from './row-sides.ts';
import type { AssemblyRows } from './rows.ts';

export interface Cover {
  readonly rect: Rect;
  /** Horní líc kusů, na kterém deska leží. */
  readonly z: number;
}

const overlap = (a: Rect, b: Rect) =>
  Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1;

/** Obdélník řady zkrácený o tu část, kterou už má dřívější deska `o`; celý zakrytý = null. */
function cut(r: Rect, o: Rect, along: 0 | 1): Rect | null {
  if (!overlap(r, o)) return r;
  // Řada podél x se zkracuje vlevo / vpravo, podél y vpředu / vzadu – na straně, kde zbude víc.
  const [a, b] = along === 0 ? ([1, 3] as const) : ([2, 0] as const);
  const left = withReach(r, a, -reach(o, b));
  const right = withReach(r, b, -reach(o, a));
  const size = (x: Rect) => (along === 0 ? x.x1 - x.x0 : x.y1 - x.y0);
  const best = size(left) >= size(right) ? left : right;
  return size(best) > 1 ? best : null;
}

const near = (a: number, b: number) => Math.abs(a - b) < 1;

/** Dvě desky zády k sobě se stejnými konci = jedna. */
function joinBack(a: Rect, b: Rect): Rect | null {
  for (const s of [0, 1, 2, 3] as const) {
    const [p, q] = [across(a, s), across(b, s)];
    if (near(p[0], q[0]) && near(p[1], q[1]) && near(reach(a, s), -reach(b, opposite(s))))
      return withReach(a, s, reach(b, s));
  }
  return null;
}

/** Desky po řadách s přesahem čela `overhang`. */
export function coverRects(rs: AssemblyRows, rects: readonly Rect[], overhang: number): Cover[] {
  const out: Cover[] = [];
  rs.rows.forEach((r, i) => {
    const own = rects[i] as Rect;
    let rect: Rect | null = withReach(own, r.turn, reach(own, r.turn) + overhang);
    for (const o of out) if (rect && near(o.z, r.box.z1)) rect = cut(rect, o.rect, r.turn % 2 ? 1 : 0);
    if (!rect) return;
    const cover = { rect, z: r.box.z1 };
    const twin = out.findIndex((o) => near(o.z, cover.z) && r.backed && joinBack(o.rect, cover.rect));
    const joined = twin < 0 ? null : joinBack((out[twin] as Cover).rect, cover.rect);
    if (joined) out[twin] = { ...cover, rect: joined };
    else out.push(cover);
  });
  return out;
}
