import pc from 'polygon-clipping';
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { wallJunction } from '../junction/wall.ts';
import { plainGraphics } from '../style/items/plain.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { fixture } from '../testing/fixture.ts';
import { fillPlace, planPoint } from './place.ts';
import { drawFillPlan } from './plan-draw.ts';

const G = {
  visible: true,
  cutPen: 1,
  projectionPen: 1,
  lineColor: '#000',
  lineType: 'solid',
} as unknown as ResolvedEffect;
type R = [number, number][];
const ring = (pts: readonly Vec2[]): R => pts.map((q) => [q.x, q.y] as [number, number]);
const ringArea = (r: R) =>
  Math.abs(
    r.reduce((a, p, i) => a + p[0] * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * p[1], 0),
  ) / 2;
const areaOf = (mp: R[][]) =>
  mp.reduce((s, poly) => s + poly.reduce((t, r, k) => t + (k === 0 ? 1 : -1) * ringArea(r), 0), 0);

function setup(arc: boolean) {
  const f = fixture();
  const typeId = f.type('Obvodová zateplená 465');
  const [w] = arc
    ? f.run('wall.create', {
        storeyId: f.storeyId,
        typeId,
        path: { kind: 'arc', start: vec(3000, 0), end: vec(-3000, 0), bulge: 1 },
      })
    : [f.line(vec(0, 0), vec(5000, 0), { typeId })];
  const [o] = f.run('window.place', { wallId: w, template: 'okno-1k', offset: arc ? 3000 : 2000 });
  return { f, w: w as string, op: f.model.openings[o as string]! };
}

/** Obrys rámu v půdorysu (x od 0 do šířky, v hloubce rámu), rozšířený o `grow` mm do stran. */
function frameBox(f: ReturnType<typeof fixture>, opId: string, grow: number): Vec2[] {
  const p = fillPlace(f.model, f.model.openings[opId]!)!;
  const [d0, d1] = [p.frameDepth + 1, p.frameDepth + p.type.frame.depth - 1];
  const [x0, x1] = [-grow, p.width + grow];
  return [planPoint(p, x0, d0), planPoint(p, x1, d0), planPoint(p, x1, d1), planPoint(p, x0, d1)];
}

describe('připomínka uživatele 2026-11-30 (okna 1 A, B): značka okna dosedá na ostění', () => {
  for (const arc of [false, true])
    it(`${arc ? 'oblouková' : 'přímá'} stěna: rám nezajede do zdi a nenechá mezeru (bez spáry)`, () => {
      const { f, w, op } = setup(arc);
      const pieces = wallJunction(f.model, f.wall(w)).layers.flat();
      const wall = pc.union(...(pieces.map((pp) => [ring(pp)]) as [pc.Geom, ...pc.Geom[]])) as R[][];
      // Uvnitř rámu žádné zdivo (ani omítka ostění).
      expect(areaOf(pc.intersection(wall, [ring(frameBox(f, op.id, -0.5))]) as R[][])).toBeLessThan(5);
      // O 2 mm širší rám se zdí překryje po obou stranách (žádná mezera).
      const depth = f.model.windowTypes[op.fill!.typeId]!.frame.depth - 2;
      const wide = areaOf(pc.intersection(wall, [ring(frameBox(f, op.id, 2))]) as R[][]);
      expect(wide).toBeGreaterThan(2 * 2 * depth * 0.8);
      // Kreslený rám (hrubá podrobnost) má rohy přímo na ostění, ne o spáru dovnitř.
      const prims = drawFillPlan(f.model, op, plainGraphics(G, 'coarse'), {
        scale: 100,
        sizes: f.model.display.paperSizes,
        cutPlane: 1000,
      });
      const rim = prims
        .filter((x) => x.source?.role === 'rám')
        .flatMap((x) => (x as unknown as { points: Vec2[] }).points);
      const p = fillPlace(f.model, op)!;
      for (const e of [planPoint(p, 0, p.frameDepth), planPoint(p, p.width, p.frameDepth)])
        expect(Math.min(...rim.map((q) => Math.hypot(q.x - e.x, q.y - e.y)))).toBeLessThan(0.01);
    });
});
