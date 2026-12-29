// Sousedé předmětu u téže zdi: zařizovací předmět zády k ní se měří na osu, vana, skříň a ostatní nábytek na hranu.
// Počítá se jen to, co stojí v pásu před lícem do hloubky předmětu a ve stejné výšce.
import { clipRect, planePolygon, rect } from '../covering/polygon.ts';
import { cabinetPart, itemPart } from '../furniture-dims/piece.ts';
import { dot } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemShape } from '../item/frame.ts';
import { faceOf, isUpright, slotOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import type { PiecePart } from '../temp-dims/types.ts';
import type { FaceLine } from './face-line.ts';
import { axisFixture, isDouble, isWallTap } from './kind.ts';
import { isMain } from './main.ts';

export interface Neighbour {
  readonly id: Id;
  /** Kraje v souřadnici líce (zleva doprava). */
  readonly lo: number;
  readonly hi: number;
  /** Osa, když se k sousedovi měří na osu. */
  readonly axis?: number;
  /** Dvojumyvadlo: osy obou mís zleva doprava, měří se od bližší. */
  readonly axes?: readonly [number, number];
  /** Do pásu jen zasahuje od kolmé stěny (žebřík na boční stěně): místo zabírá, ale míra od něj nezačíná. */
  readonly aside?: true;
}

/** Pás, ve kterém se soused hledá: hloubka před lícem a výšky nad ±0 (mm). */
export interface Band {
  readonly storeyId: Id;
  readonly depth: number;
  readonly z0: number;
  readonly z1: number;
  /** Hledá se místo pro baterii: vadí jí jen druhá baterie a to, co je v její výšce. */
  readonly tap?: boolean;
}

/** Předmět zády u stěny, i když na ní není uchycený (mm od líce). */
const BY_WALL = 300;
const FAR = 1e6;
/** Kus blíž než tolik k líci stojí u něj a vyplňuje roh (vana, linka), dál jen zasahuje do pásu (mm). */
const AT_WALL = 100;

/** Rozsah části kusu v pásu před lícem a jeho vzdálenost od líce; null = není v něm. */
function rangeIn(line: FaceLine, p: PiecePart, b: Band): { lo: number; hi: number; gap: number } | null {
  if (Math.min(p.z1, b.z1) - Math.max(p.z0, b.z0) <= 1) return null;
  const local = p.outline.map((q) => ({ x: line.tOf(q), y: line.depthOf(q) }));
  const inside = clipRect(planePolygon(local), rect(-FAR, 1, FAR, Math.max(2, b.depth - 1))).flatMap(
    (x) => x.outer,
  );
  if (!inside.length) return null;
  const xs = inside.map((q) => q.x);
  return { lo: Math.min(...xs), hi: Math.max(...xs), gap: Math.min(...inside.map((q) => q.y)) };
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

/** Osy mís dvojumyvadla se středem na ose `t`. */
function bowlsOf(m: Model, it: Item, t: number): Pick<Neighbour, 'axes'> {
  const quarter = isDouble(m, it) ? (itemShape(m, it)?.width ?? 0) / 4 : 0;
  return quarter ? { axes: [t - quarter, t + quarter] } : {};
}

/** Kus leží na desce nebo v přihrádce – místo u zdi zabírá skříň, ne on. */
const carried = (it: Item) => !!slotOf(it) || (!!faceOf(it) && !isUpright(faceOf(it)?.side ?? 'top'));

/** Výška těles kusu nad ±0. */
export function bodyHeights(m: Model, it: Item): { z0: number; z1: number } {
  const s = itemShape(m, it);
  const { z0 } = itemFrame(m, it, s?.width ?? 0);
  const boxes = s?.boxes ?? [];
  return {
    z0: z0 + Math.min(...boxes.map((b) => b.z)),
    z1: z0 + Math.max(...boxes.map((b) => b.z + b.dz)),
  };
}

interface Standing {
  readonly id: Id;
  readonly part: PiecePart;
  readonly item?: Item;
  readonly tap?: boolean;
}

/** Kus s výškou, kterou opravdu zabírá: baterie začíná svým spodním dílem, ne podlahou. */
function standingItem(m: Model, item: Item): Standing {
  const tap = isWallTap(m, item);
  const part = itemPart(m, item);
  return { id: item.id, part: tap ? { ...part, ...bodyHeights(m, item) } : part, item, tap };
}

/** Kusy podlaží s obrysem a výškou; jednou pro model, při pohybu myši se nepočítají znovu. */
const standing = modelMemo(
  (storeyId: Id) => storeyId,
  (m, storeyId: Id): Standing[] => [
    ...Object.values(m.items ?? {})
      .filter((it) => it.storeyId === storeyId && isMain(it) && !carried(it))
      .map((item) => standingItem(m, item)),
    ...Object.values(m.cabinets ?? {})
      .filter((c) => c.storeyId === storeyId && isMain(c) && c.boards.length > 0)
      .map((c) => ({ id: c.id, part: cabinetPart(m, c) })),
  ],
);

export function neighbours(m: Model, line: FaceLine, b: Band, own: ReadonlySet<Id>): Neighbour[] {
  return standing(m, b.storeyId)
    .flatMap(({ id, part, item, tap }): Neighbour[] => {
      if (own.has(id) || (tap && !b.tap)) return [];
      const axis = item ? axisOf(m, line, item) : null;
      const r = rangeIn(line, part, axis === null ? b : { ...b, z0: -FAR, z1: FAR });
      if (!r) return [];
      const { gap, ...range } = r;
      if (axis !== null && item) return [{ id, ...range, axis, ...bowlsOf(m, item, axis) }];
      return [{ id, ...range, ...(gap > AT_WALL && { aside: true as const }) }];
    })
    .sort((x, y) => x.lo - y.lo);
}
