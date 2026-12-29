// Náhled vkládaného zařízení: kam ho klik položí (střed kazety, celé padesátky od stěny, osa úrovně) a jak se rozdělí řada. Příkaz potom
// dostane bod, který náhled ukázal.
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { FixtureBody } from '../electro/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { ensureFixtureType, kindLength, typeBody, type FixtureKind } from './library.ts';
import { ring, ceilingOver, roomAt } from './place.ts';
import { tileCenter } from './tile-spot.ts';
import { areaOver, autoRow, AXIS, frameAt, reach, rowPoints, STEP, type RowSpec } from './row.ts';

const spotOf = (storeyId: Id) => ({
  storeyId,
  ...{ status: 'new' as const, variant: { kind: 'main' } as const },
});

/** Poloha ve směru osy: střed úrovně, když je blízko, jinak celé padesátky od stěny. */
function snapped(m: Model, storeyId: Id, p: Vec2, back: Vec2, ahead: Vec2): number {
  const { area, room } = areaOver(m, spotOf(storeyId), p);
  const [a, b] = [reach(area, p, back), reach(area, p, ahead)];
  if (Math.abs(a - b) <= 2 * AXIS) return (b - a) / 2;
  const wall = reach(room.length ? room : area, p, back);
  return Math.round(wall / STEP) * STEP - wall;
}

/** Tvar nového kusu. */
function kindBody(m: Model, kind: FixtureKind): FixtureBody {
  const { type } = ensureFixtureType(m, kind);
  return { ...typeBody(type), ...(kindLength(kind) && { width: kindLength(kind) as number }) };
}

/** Bod, do kterého klik zařízení položí; null = mimo podhled i místnost. S `kind` sedne v kazetách na střed kazety. */
export function fixtureSpot(m: Model, storeyId: Id, p: Vec2, free = false, kind?: FixtureKind): Vec2 | null {
  const of = spotOf(storeyId);
  if (!ceilingOver(m, of, p) && !roomAt(m, of, p)) return null;
  if (free) return p;
  const tile = kind && tileCenter(m, of, p, kindBody(m, kind), frameAt(m, of, p)?.u ?? { x: 1, y: 0 });
  if (tile) return tile;
  const [l, r, t, b] = [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ] as const;
  return { x: p.x + snapped(m, storeyId, p, l, r), y: p.y - snapped(m, storeyId, p, t, b) };
}

/** Obrys kusu nebo celé řady pod kurzorem; `row` = čísla navržené řady. */
export function fixtureGhost(
  m: Model,
  storeyId: Id,
  kind: FixtureKind,
  at: Vec2,
  asRow = false,
): { rings: Vec2[][]; row: RowSpec | null } {
  const body = kindBody(m, kind);
  const f = frameAt(m, spotOf(storeyId), at);
  const u = f?.u ?? { x: 1, y: 0 };
  const row = asRow && f ? autoRow(f, dot(sub(at, f.origin), f.v)) : null;
  const points = f && row ? rowPoints(f, row) : [at];
  return { rings: points.map((q) => ring(body, q, u)), row };
}
