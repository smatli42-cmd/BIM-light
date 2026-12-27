// Přichycení úrovně podhledu při kreslení a tahu myší (maketa podhledů): strana ke stěně, střed na osu místnosti nebo
// na osu stolu pod úrovní, jinak po 50 mm. Totéž zarovnání dávají příkazy ceiling.moveLevel a updateLevel.
import { isTable } from '../cabinet/table.ts';
import { cabinetFootprint } from '../cabinet/pick.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemOutline } from '../item/frame.ts';
import type { Model } from '../model/types.ts';
import { boxOf, wallsAround, type LevelBox } from './level-box.ts';
import { insidePolys } from './segments.ts';
import type { CeilingSolved } from './solve.ts';

/** Dosah přichycení a krok mimo něj (mm). */
export const LEVEL_SNAP = { reach: 130, step: 50 } as const;

export interface TableUnder {
  readonly id: Id;
  readonly box: LevelBox;
}

const isTableType = (m: Model, typeId: Id): boolean => {
  const source = m.itemTypes[typeId]?.source;
  return !!source && 'template' in source && source.template === 'table';
};

/** Stoly stojící pod podhledem (předmět druhu stůl i vlastní stůl z editoru nábytku). */
export const tablesUnder = (m: Model, s: CeilingSolved): TableUnder[] =>
  tablesIn(m, s.ceiling.storeyId, s.plan);

/** Stoly stojící na ploše podlaží, i když nad nimi podhled není. */
export function tablesIn(m: Model, storeyId: Id, plan: readonly PlanePolygon[]): TableUnder[] {
  const items = Object.values(m.items)
    .filter((i) => i.storeyId === storeyId && isTableType(m, i.typeId))
    .map((i) => ({ id: i.id, pts: itemOutline(m, i) }));
  const own = Object.values(m.cabinets)
    .filter((c) => c.storeyId === storeyId && isTable(c))
    .map((c) => ({ id: c.id, pts: cabinetFootprint(m, c) }));
  return [...items, ...own]
    .filter((t) => t.pts.length)
    .map((t) => ({ id: t.id, box: boxOf(t.pts) }))
    .filter(({ box }) => insidePolys(center(box), plan));
}

export const center = (b: LevelBox): Vec2 => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
export const moved = (b: LevelBox, v: Vec2): LevelBox => ({
  x0: b.x0 + v.x,
  y0: b.y0 + v.y,
  x1: b.x1 + v.x,
  y1: b.y1 + v.y,
});

/** Nejbližší stůl pod úrovní (podle středů). */
export function nearestTable(tables: readonly TableUnder[], b: LevelBox): TableUnder | undefined {
  const c = center(b);
  const far = (t: TableUnder) => Math.hypot(center(t.box).x - c.x, center(t.box).y - c.y);
  return [...tables].sort((p, q) => far(p) - far(q))[0];
}

export interface LevelSnap {
  readonly box: LevelBox;
  /** Čáry, ke kterým se úroveň přichytila. */
  readonly guides: readonly (readonly [Vec2, Vec2])[];
  /** K čemu se přichytila, nebo null. */
  readonly label: string | null;
}

interface Target {
  readonly at: number;
  readonly line: number;
  readonly label: string;
}

/** Posun podél jedné osy: nejbližší cíl v dosahu, jinak krok od stěny. */
function along(lo: number, hi: number, wall: readonly [number, number], axes: Target[], reach: number) {
  const size = hi - lo;
  const targets = [
    { at: wall[0], line: wall[0], label: 'stěna' },
    { at: wall[1] - size, line: wall[1], label: 'stěna' },
    ...axes.map((a) => ({ ...a, at: a.line - size / 2 })),
  ];
  const [best] = targets
    .filter((t) => Math.abs(t.at - lo) < reach)
    .sort((p, q) => Math.abs(p.at - lo) - Math.abs(q.at - lo));
  if (best) return { shift: best.at - lo, target: best };
  const stepped = wall[0] + Math.round((lo - wall[0]) / LEVEL_SNAP.step) * LEVEL_SNAP.step;
  const kept = size > wall[1] - wall[0] ? stepped : Math.max(wall[0], Math.min(wall[1] - size, stepped));
  return { shift: kept - lo, target: null };
}

/** Obdélník přichycený ke stěnám podhledu a k osám; `reach` = dosah v mm. */
export function snapLevelBox(
  s: Pick<CeilingSolved, 'plan'>,
  tables: readonly TableUnder[],
  b: LevelBox,
  reach: number = LEVEL_SNAP.reach,
): LevelSnap {
  const w = wallsAround(s.plan, b);
  const room = center(boxOf(s.plan.flatMap((p) => p.outer)));
  const axes = (k: 'x' | 'y'): Target[] => [
    { at: 0, line: room[k], label: 'osa místnosti' },
    ...tables.map((t) => ({ at: 0, line: center(t.box)[k], label: 'osa stolu' })),
  ];
  const x = along(b.x0, b.x1, [w.x0, w.x1], axes('x'), reach);
  const y = along(b.y0, b.y1, [w.y0, w.y1], axes('y'), reach);
  const box = moved(b, { x: x.shift, y: y.shift });
  const guides: [Vec2, Vec2][] = [];
  if (x.target)
    guides.push([
      { x: x.target.line, y: w.y0 },
      { x: x.target.line, y: w.y1 },
    ]);
  if (y.target)
    guides.push([
      { x: w.x0, y: y.target.line },
      { x: w.x1, y: y.target.line },
    ]);
  const labels = [...new Set([x.target?.label, y.target?.label].filter(Boolean))];
  return { box, guides, label: labels.join(', ') || null };
}

/** Obdélník od rohu `a` k rohu `b` tahem: rohy se chytají ke stěnám, jinak po 50 mm. */
export function dragLevelBox(
  plan: readonly PlanePolygon[],
  a: Vec2,
  b: Vec2,
  reach: number = LEVEL_SNAP.reach,
): LevelBox {
  const w = wallsAround(plan, boxOf([a, b]));
  const snap = (v: number, lo: number, hi: number) => {
    if (v < lo + reach) return lo;
    if (v > hi - reach) return hi;
    return lo + Math.round((v - lo) / LEVEL_SNAP.step) * LEVEL_SNAP.step;
  };
  return boxOf([a, b].map((p) => ({ x: snap(p.x, w.x0, w.x1), y: snap(p.y, w.y0, w.y1) })));
}
