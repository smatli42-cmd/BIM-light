// Volné místo pro předstěnu na líci stěny (maketa „vyplní mezeru“): od rohu nebo souseda k rohu nebo sousedovi.
// Umyvadlo, WC a radiátor místo nezabírají, na předstěnu přejdou (Rozhodl Code 36).
import type { FaceLine } from '../fixture/face-line.ts';
import { axisFixture } from '../fixture/kind.ts';
import { neighbours } from '../fixture/neighbours.ts';
import { faceRun } from '../fixture/run.ts';
import { freeGaps } from '../fixture/spot.ts';
import type { Id } from '../ids/index.ts';
import { faceOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import type { FrontSpan } from './place.ts';

export type { FrontSpan };

/** Výchozí hloubka a výška (mm) podle návrhu kap. 4. */
export const FRONT = { depth: 200, height: 1200 } as const;
/** Užší místo předstěnu neudělá (mm). */
export const FRONT_MIN = 100;

/** Předměty na líci, které přejdou na předstěnu: visí na něm a měří se na osu. */
export const movedItems = (m: Model, line: FaceLine, s: FrontSpan): Item[] =>
  Object.values(m.items ?? {}).filter((it) => {
    const h = faceOf(it)?.host;
    if (!h || !('wall' in h) || h.wall !== line.wall.id || h.face !== line.face) return false;
    const t = line.tOf(it.point);
    return axisFixture(m, it) && t > s.lo && t < s.hi;
  });

export interface FrontSize {
  readonly depth: number;
  /** Výška horní hrany nad podlahou podlaží; null = ke stropu. */
  readonly height: number | null;
}

/** Volná místa úseku líce kolem `t`. */
export function frontGaps(m: Model, line: FaceLine, t: number, size: FrontSize, own?: Id): FrontSpan[] {
  const z = m.storeys[line.wall.storeyId]?.elevation ?? 0;
  const run = faceRun(own ? without(m, own) : m, line, t);
  const top = size.height ?? m.storeys[line.wall.storeyId]?.height ?? 3000;
  const band = { storeyId: line.wall.storeyId, depth: size.depth, z0: z, z1: z + top };
  const stay = (id: Id) => {
    const it = m.items?.[id];
    return !it || !axisFixture(m, it);
  };
  const near = neighbours(m, line, band, new Set()).filter(
    (n) => stay(n.id) && n.hi > run.left.t && n.lo < run.right.t,
  );
  return freeGaps({ run, near }).filter((g) => g.hi - g.lo >= FRONT_MIN);
}

/** Mezera, kterou předstěna vyplní: ta, ve které je `t`, jinak nejbližší. */
export function gapAt(m: Model, line: FaceLine, t: number, size: FrontSize): FrontSpan | null {
  const away = (g: FrontSpan) => Math.max(g.lo - t, 0, t - g.hi);
  return [...frontGaps(m, line, t, size)].sort((a, b) => away(a) - away(b))[0] ?? null;
}

/** Model bez stěny `id` (konec předstěny se hledá, jako by tu nebyla). */
export function without(m: Model, id: Id): Model {
  const { [id]: _own, ...elements } = m.elements;
  return { ...m, elements };
}
