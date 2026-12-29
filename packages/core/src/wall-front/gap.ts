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
import { openingLevels } from '../opening/geometry.ts';
import type { FrontSpan } from './place.ts';
import { withoutWalls } from './without.ts';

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

/** Výškový pás předstěny (mm od ±0,000). */
function bandOf(m: Model, line: FaceLine, height: number | null) {
  const s = m.storeys[line.wall.storeyId];
  const z0 = s?.elevation ?? 0;
  return { z0, z1: z0 + (height ?? s?.height ?? 3000) };
}

/** Dveře, okna s nízkým parapetem a výklenky: předstěna by je zakryla. */
const holes = (m: Model, line: FaceLine, band: { z0: number; z1: number }) =>
  Object.values(m.openings).flatMap((o) => {
    if (o.hostId !== line.wall.id) return [];
    const { bottom, top } = openingLevels(m, o, line.wall);
    const [a, b] = [line.toT(o.offset), line.toT(o.offset + o.width)];
    return bottom < band.z1 - 1 && top > band.z0 + 1
      ? [{ id: o.id, lo: Math.min(a, b), hi: Math.max(a, b) }]
      : [];
  });

/** Otvory, které by předstěna v úseku `s` a do výšky `height` zakryla . */
export const coveredHoles = (m: Model, line: FaceLine, s: FrontSpan, height: number | null) =>
  holes(m, line, bandOf(m, line, height)).filter((o) => o.hi > s.lo + 1 && o.lo < s.hi - 1);

/** Volná místa úseku líce kolem `t`. */
export function frontGaps(m: Model, line: FaceLine, t: number, size: FrontSize, own?: Id): FrontSpan[] {
  const run = faceRun(own ? withoutWalls(m, [own]) : m, line, t);
  const band = { storeyId: line.wall.storeyId, depth: size.depth, ...bandOf(m, line, size.height) };
  const stay = (id: Id) => {
    const it = m.items?.[id];
    return !it || !axisFixture(m, it);
  };
  const near = [...neighbours(m, line, band, new Set()).filter((n) => stay(n.id)), ...holes(m, line, band)]
    .filter((n) => n.hi > run.left.t && n.lo < run.right.t)
    .sort((a, b) => a.lo - b.lo);
  return freeGaps({ run, near }).filter((g) => g.hi - g.lo >= FRONT_MIN);
}

/** Mezera, kterou předstěna vyplní: ta, ve které je `t`, jinak nejbližší. */
export function gapAt(m: Model, line: FaceLine, t: number, size: FrontSize): FrontSpan | null {
  const away = (g: FrontSpan) => Math.max(g.lo - t, 0, t - g.hi);
  return [...frontGaps(m, line, t, size)].sort((a, b) => away(a) - away(b))[0] ?? null;
}
