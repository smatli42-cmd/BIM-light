// Volná plocha podlaží pro kolizní test domu s podkrovím: kam se dostane kruh daného průměru (člověk potřebuje
// 800 mm). Mřížka po 25 mm; překážky jsou zdi bez světlé šířky dveří, zařízení do výšky postavy, zábradlí, schodiště
// a jeho otvor.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { solidPlan, wallPlan } from '../stair/clash-geom.ts';
import { stairAllSolids } from '../stair/solids-all.ts';
import { allWalls } from '../wall/queries.ts';
import { H, STAIR, W, X } from './loft-house-plan.ts';
import { elevation, model, openingZones, pieces, railings } from './loft-house-test-kit.ts';

const STEP = 25;
/** Pod touto výškou je kus překážka, i když nestojí na podlaze. */
const HEAD = 2000;
/** Zárubeň: světlá šířka dveří je na každé straně o tolik menší než stavební otvor (900 → 800). */
const JAMB = 50;
const [COLS, ROWS] = [W / STEP + 1, H / STEP + 1];

const segmentDistance = (p: Vec2, a: Vec2, b: Vec2): number => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};
export function inside(p: Vec2, ring: readonly Vec2[]): boolean {
  let hit = false;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y)) hit = !hit;
  });
  return hit;
}
/** Vzdálenost bodu od plochy (uvnitř 0). */
export const distance = (p: Vec2, ring: readonly Vec2[]): number =>
  inside(p, ring)
    ? 0
    : Math.min(...ring.map((a, i) => segmentDistance(p, a, ring[(i + 1) % ring.length] as Vec2)));

/** Úsek přímé zdi mezi `t0` a `t1` (mm od začátku) přes celou tloušťku. */
function wallPieces(storeyId: Id): Vec2[][] {
  const doors = openingZones(storeyId, 1).filter((z) => z.bottom <= elevation(storeyId) + 50);
  return allWalls(model)
    .filter((w) => w.storeyId === storeyId && w.path.kind === 'line')
    .flatMap((w) => {
      const { box } = wallPlan(model, w);
      const alongX = Math.abs(w.path.end.x - w.path.start.x) > Math.abs(w.path.end.y - w.path.start.y);
      const k = alongX ? 'x' : 'y';
      const gaps = doors
        .filter((z) => z.wall?.id === w.id)
        .map((z) => z.rect.map((q) => q[k]))
        .map((v) => [Math.min(...v) + JAMB, Math.max(...v) - JAMB] as const)
        .sort((a, b) => a[0] - b[0]);
      // Obrys zdi s otvory je po kusech: vezme se celá délka osy a z ní se ubere světlá šířka dveří.
      const ends = [w.path.start[k], w.path.end[k]].sort((a, b) => a - b) as [number, number];
      const marks = [ends[0], ...gaps.flat(), ends[1]];
      const across = alongX ? [box.min.y, box.max.y] : [box.min.x, box.max.x];
      const out: Vec2[][] = [];
      for (let i = 0; i < marks.length; i += 2) {
        const [a, b] = [marks[i] as number, marks[i + 1] as number];
        const [lo, hi] = across as [number, number];
        const corners = [[a, lo], [b, lo], [b, hi], [a, hi]] as const; // prettier-ignore
        if (b > a) out.push(corners.map(([u, v]) => (alongX ? { x: u, y: v } : { x: v, y: u })));
      }
      return out;
    });
}

function obstacles(storeyId: Id): Vec2[][] {
  const floor = elevation(storeyId);
  // Deska do L se bere po kusech, ostatní zařízení obalem.
  const furniture = pieces
    .filter((p) => p.storeyId === storeyId && p.z0 < floor + HEAD)
    .flatMap((p) => (p.front.x || p.front.y ? [p.ring] : p.solids.map((s) => s.hull)));
  const stair = Object.values(model.stairs).flatMap((s) => stairAllSolids(model, s).map(solidPlan));
  // V podkroví je překážkou otvor schodiště, v 1.NP schody, pod kterými se nedá projít.
  const { start, y0 } = STAIR;
  const hole = [
    { x: X.kitchen[1], y: y0 },
    { x: start, y: y0 },
    { x: start, y: H },
    { x: X.kitchen[1], y: H },
  ];
  const steps =
    floor > 0 ? [hole] : stair.filter((s) => s.z0 < floor + HEAD && s.hull.length > 2).map((s) => s.hull);
  const rails = floor > 0 ? railings(storeyId).map((s) => s.hull) : [];
  return [...wallPieces(storeyId), ...furniture, ...steps, ...rails.filter((r) => r.length > 2)];
}

/** Body, kam se z bodu `from` dostane kruh o průměru `width`. */
export function reach(storeyId: Id, from: Vec2, width: number): Vec2[] {
  const blocked = new Uint8Array(COLS * ROWS);
  const r = width / 2;
  for (const ring of obstacles(storeyId)) {
    const [xs, ys] = [ring.map((q) => q.x), ring.map((q) => q.y)];
    const span = (v: number[], n: number) =>
      [
        Math.max(0, Math.floor((Math.min(...v) - r) / STEP)),
        Math.min(n - 1, Math.ceil((Math.max(...v) + r) / STEP)),
      ] as const;
    const [[i0, i1], [j0, j1]] = [span(xs, COLS), span(ys, ROWS)];
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++)
        if (!blocked[j * COLS + i] && distance({ x: i * STEP, y: j * STEP }, ring) < r - 1)
          blocked[j * COLS + i] = 1;
  }
  const first = Math.round(from.y / STEP) * COLS + Math.round(from.x / STEP);
  const seen = new Set<number>(blocked[first] ? [] : [first]);
  for (const c of seen) {
    const [i, j] = [c % COLS, Math.floor(c / COLS)];
    for (const [a, b] of [
      [i + 1, j],
      [i - 1, j],
      [i, j + 1],
      [i, j - 1],
    ] as const)
      // prettier-ignore
      if (a >= 0 && b >= 0 && a < COLS && b < ROWS && !blocked[b * COLS + a]) seen.add(b * COLS + a);
  }
  return [...seen].map((c) => ({ x: (c % COLS) * STEP, y: Math.floor(c / COLS) * STEP }));
}
