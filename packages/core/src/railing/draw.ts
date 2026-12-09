// Kresba zábradlí v půdorysu (katalog-schodiste 34, ČSN 01 3420): madlo jednou čarou v ose (hrubá, střední),
// dvěma tenkými čarami po líci madla v jemné podrobnosti a sloupky obrysem. Část, jejíž spodek je nad rovinou
// řezu (zábradlí na rameni nad zlomem), čarou nad řezem jako schodiště (položka railing.above); v podlaží nad celé plně.
// Všechny čáry tenké (významy čar „Schodiště a zábradlí…“, pokyn uživatele 2026-12-09).
// Pero, barva a typ čáry z funkce grafiky (základ 11).
import type { Vec3 } from '../covering/frame.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { add, dist, leftNormal, mul, type Vec2 } from '../geometry/index.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { Detail } from '../style/types.ts';
import type { RailingGeometry } from './geometry.ts';
import { offsetPolyline } from './offset.ts';
import type { Railing } from './types.ts';

export interface RailingPlanContext {
  /** Rovina řezu nad ±0; null = celé plně (podlaží nad schodištěm). */
  readonly cutZ: number | null;
  readonly detail: Detail;
}

type Part = 'below' | 'above';
interface Run {
  part: Part;
  points: Vec2[];
}

/** Osa madla rozdělená na části pod / nad rovinou řezu (podle spodku zábradlí). */
export function railRuns(g: RailingGeometry, cutZ: number | null): Run[] {
  const lift = g.height - g.type.topRail.depth / 2;
  const rail = g.parts.rail.map((p) => ({ x: p.x, y: p.y, z: p.z - lift }));
  const runs: Run[] = [];
  const put = (part: Part, a: Vec3, b: Vec3) => {
    if (dist(a, b) < 0.5) return;
    const last = runs[runs.length - 1];
    if (last && last.part === part) last.points.push({ x: b.x, y: b.y });
    else
      runs.push({
        part,
        points: [
          { x: a.x, y: a.y },
          { x: b.x, y: b.y },
        ],
      });
  };
  for (let i = 1; i < rail.length; i++) {
    const a = rail[i - 1] as Vec3;
    const b = rail[i] as Vec3;
    if (cutZ === null) {
      put('below', a, b);
      continue;
    }
    const pa: Part = a.z > cutZ ? 'above' : 'below';
    const pb: Part = b.z > cutZ ? 'above' : 'below';
    if (pa === pb) put(pa, a, b);
    else {
      const k = (cutZ - a.z) / (b.z - a.z);
      const m = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: cutZ };
      put(pa, a, m);
      put(pb, m, b);
    }
  }
  return runs;
}

/** Obrys sloupku v půdorysu: obdélník, u trubky kruh (16 úseků). */
function postOutline(c: Vec2, t: Vec2, w: number, d: number, round: boolean): Vec2[] {
  const n = leftNormal(t);
  const at = (u: number, v: number) => add(add(c, mul(t, u * (w / 2))), mul(n, v * (d / 2)));
  if (round)
    return Array.from({ length: 16 }, (_, i) => at(Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)));
  return [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
}

/** Primitiva zábradlí v půdorysu. */
export function drawRailingPlan(
  r: Railing,
  g: RailingGeometry,
  ctx: RailingPlanContext,
  gx: ElementGraphics,
): Primitive[] {
  const eff = gx.effect;
  if (!eff.visible) return [];
  const solid = gx.item('railing.lines')?.stroke;
  const above = gx.item('railing.above')?.stroke;
  const src = (role: string) => ({ elementId: r.id, role });
  const out: Primitive[] = [];
  const fine = ctx.detail === 'fine';
  const w = g.type.topRail.width;
  for (const run of railRuns(g, ctx.cutZ)) {
    const stroke = run.part === 'below' ? solid : above;
    if (!stroke) continue;
    const lines = fine
      ? [offsetPolyline(run.points, w / 2), offsetPolyline(run.points, -w / 2)]
      : [run.points];
    for (const points of lines)
      out.push({ kind: 'line', points, closed: false, stroke, source: src('madlo') });
  }
  if (fine && solid && g.type.posts.width > 0)
    for (const b of g.parts.bars) {
      if (b.kind !== 'post' || (ctx.cutZ !== null && b.a.z > ctx.cutZ)) continue;
      const points = postOutline(b.a, b.t, b.w, b.d, b.round);
      out.push({ kind: 'line', points, closed: true, stroke: solid, source: src('sloupek') });
    }
  return out;
}
