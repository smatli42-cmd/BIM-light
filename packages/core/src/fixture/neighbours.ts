// Sousedé předmětu u téže zdi: zařizovací předmět zády k ní se měří na osu, vana, skříň a ostatní nábytek na hranu.
// Počítá se jen to, co stojí v pásu před lícem do hloubky předmětu a ve stejné výšce.
import { clipRect, planePolygon, rect } from '../covering/polygon.ts';
import { cabinetPart, itemPart } from '../furniture-dims/piece.ts';
import { dot } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemShape } from '../item/frame.ts';
import { faceOf, isUpright, slotOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import type { PiecePart } from '../temp-dims/types.ts';
import type { FaceLine } from './face-line.ts';
import { axisFixture } from './kind.ts';

export interface Neighbour {
  readonly id: Id;
  /** Kraje v souřadnici líce (zleva doprava). */
  readonly lo: number;
  readonly hi: number;
  /** Osa, když se k sousedovi měří na osu. */
  readonly axis?: number;
}

/** Pás, ve kterém se soused hledá: hloubka před lícem a výšky nad ±0 (mm). */
export interface Band {
  readonly storeyId: Id;
  readonly depth: number;
  readonly z0: number;
  readonly z1: number;
}

/** Předmět zády u stěny, i když na ní není uchycený (mm od líce). */
const BY_WALL = 300;
const FAR = 1e6;

/** Rozsah části kusu v pásu před lícem; null = není v něm. */
function rangeIn(line: FaceLine, p: PiecePart, b: Band): { lo: number; hi: number } | null {
  if (Math.min(p.z1, b.z1) - Math.max(p.z0, b.z0) <= 1) return null;
  const local = p.outline.map((q) => ({ x: line.tOf(q), y: line.depthOf(q) }));
  const xs = clipRect(planePolygon(local), rect(-FAR, 1, FAR, Math.max(2, b.depth - 1)))
    .flatMap((x) => x.outer)
    .map((q) => q.x);
  return xs.length ? { lo: Math.min(...xs), hi: Math.max(...xs) } : null;
}

/** Osa předmětu, který stojí zády k tomuto líci. */
function axisOf(m: Model, line: FaceLine, it: Item): number | null {
  if (!axisFixture(m, it)) return null;
  const s = itemShape(m, it);
  const d = line.depthOf(it.point);
  if (!s || d < -BY_WALL || d > BY_WALL) return null;
  const t = line.tOf(it.point);
  return dot(itemFrame(m, it, s.width).ey, line.at(t).out) > 0.999 ? t : null;
}

const here =
  (b: Band, own: ReadonlySet<Id>) =>
  (x: { id: Id; storeyId: Id; status: string; variant: { kind: string } }) =>
    x.storeyId === b.storeyId && x.variant.kind === 'main' && x.status !== 'demolished' && !own.has(x.id);

/** Kus leží na desce nebo v přihrádce – místo u zdi zabírá skříň, ne on. */
const carried = (it: Item) => !!slotOf(it) || (!!faceOf(it) && !isUpright(faceOf(it)?.side ?? 'top'));

export function neighbours(m: Model, line: FaceLine, b: Band, own: ReadonlySet<Id>): Neighbour[] {
  const ok = here(b, own);
  const items = Object.values(m.items ?? {}).flatMap((it): Neighbour[] => {
    if (!ok(it) || carried(it)) return [];
    const axis = axisOf(m, line, it);
    const r = rangeIn(line, itemPart(m, it), axis === null ? b : { ...b, z0: -FAR, z1: FAR });
    return r ? [{ id: it.id, ...r, ...(axis !== null && { axis }) }] : [];
  });
  const cabinets = Object.values(m.cabinets ?? {}).flatMap((c): Neighbour[] => {
    const r = ok(c) && c.boards.length ? rangeIn(line, cabinetPart(m, c), b) : null;
    return r ? [{ id: c.id, ...r }] : [];
  });
  return [...items, ...cabinets].sort((x, y) => x.lo - y.lo);
}
