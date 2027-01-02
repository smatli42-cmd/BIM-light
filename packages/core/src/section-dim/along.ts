// Kóta podél šikminy mezi konci čar (délka krokve nebo střechy po spádu): směr dává čára prvního konce a `offset` je kolmá
// vzdálenost kótovací čáry od něj (mm, kladně nad šikminu), takže kóta jde s prvkem i po změně sklonu.
import { cross, dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import { viewShows } from '../view/hidden.ts';
import type { SectionLineSnap } from './align.ts';
import { isPointRef, pointOf, type DimPoint } from './line-ends.ts';
import type { SectionDimension, SectionDimOrientation, SectionDimRef } from './types.ts';

type Placed = Pick<SectionDimension, 'orientation' | 'a' | 'b' | 'offset'>;

const normal = (t: Vec2): Vec2 => ({ x: -t.y, y: t.x });
const shift = (p: Vec2, v: Vec2, k: number): Vec2 => ({ x: p.x + v.x * k, y: p.y + v.y * k });

/** Měří kóta podél šikminy (ne kolmo mezi líci)? */
export const isAlong = (d: Pick<Placed, 'orientation' | 'a' | 'b'>): boolean =>
  d.orientation === 'aligned' && isPointRef(d.a) && isPointRef(d.b);

/** Jde mezi konci měřit podél šikminy: čáry jsou rovnoběžné a konce leží podél nich, ne nad sebou. */
export function runsAlong(a: DimPoint, b: DimPoint): boolean {
  if (!a.dir || !b.dir || Math.abs(cross(a.dir, b.dir)) > 1e-3) return false;
  const v = sub(b.at, a.at);
  return Math.abs(dot(v, a.dir)) > Math.max(1, Math.abs(cross(a.dir, v)));
}

/** Konce kótovací čáry podél šikminy; null = některý konec v řezu není. */
export function alongPoints(m: Model, s: Section, d: Placed): [Vec2, Vec2] | null {
  const [a, b] = [pointOf(m, s, d.a), pointOf(m, s, d.b)];
  if (!a?.dir || !b || !runsAlong(a, b)) return null;
  const p = shift(a.at, normal(a.dir), d.offset);
  return [p, shift(p, a.dir, dot(sub(b.at, a.at), a.dir))];
}

/** Kolmá vzdálenost bodu `p` od konce `a` (opak alongPoints). */
export const alongOffset = (a: DimPoint, p: Vec2): number => (a.dir ? dot(sub(p, a.at), normal(a.dir)) : 0);

/** `offset` úseku řetězu od konce `from`, aby ležel v jedné přímce s prvním úsekem od `first` (konce na různých vrstvách). */
export function chainOffset(
  m: Model,
  s: Section,
  o: SectionDimOrientation,
  [first, from]: readonly [SectionDimRef, SectionDimRef],
  offset: number,
): number {
  if (first === from) return offset;
  const [p, q] = o === 'aligned' ? [pointOf(m, s, first), pointOf(m, s, from)] : [];
  return p?.dir && q?.dir ? alongOffset(q, shift(p.at, normal(p.dir), offset)) : offset;
}

/** Kóty podél téže šikminy: jak daleko od konce `a` leží jejich čára. */
export function alongRows(m: Model, sectionId: Id, a: DimPoint) {
  const s = m.sections[sectionId];
  if (!s || !a.dir) return [];
  const { dir } = a;
  return Object.values(m.sectionDims).flatMap((e) => {
    if (e.sectionId !== sectionId || !isAlong(e) || !viewShows(m, s, e.id)) return [];
    const pts = alongPoints(m, s, e);
    const own = pointOf(m, s, e.a)?.dir;
    return pts && own && Math.abs(cross(own, dir)) < 1e-3
      ? [{ id: e.id, offset: alongOffset(a, pts[0]), pts }]
      : [];
  });
}

/** Poloha čáry u bodu `p`, zarovnaná na kótu podél téže šikminy do `tol` mm (pravidla-interakce / kóty 3). */
export function snapAlongDim(
  m: Model,
  sectionId: Id,
  a: DimPoint,
  p: Vec2,
  tol: number,
  exclude: ReadonlySet<Id> = new Set(),
): SectionLineSnap {
  const at = alongOffset(a, p);
  const near = alongRows(m, sectionId, a)
    .filter((e) => !exclude.has(e.id) && Math.abs(e.offset - at) <= tol)
    .sort((x, y) => Math.abs(x.offset - at) - Math.abs(y.offset - at))[0];
  if (!near || !a.dir) return { offset: at, alignWith: null, guide: null };
  const foot = shift(p, normal(a.dir), near.offset - at);
  return { offset: near.offset, alignWith: near.id, guide: [near.pts[0], foot] };
}
