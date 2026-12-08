// Napojení monolitického ramene na podestu (hlášení uživatele 2026-12-09, C7 bod 5): spodní líc ramene přejde
// do spodního líce podesty v jejich průsečíku (zalomení, Archicad / Revit monolit), bez zubu a bez mezery
// pod obkladem podstupnice. Zkouší se průřez v ose: tělesa ramen a podesty se promítnou do roviny (u, z).
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';
import { allStairs, stairGeometry } from '../geometry.ts';
import type { StairGeometry } from '../geometry.ts';
import { stairSolids } from '../solids.ts';

const P = 'navrh-schodiste-ai-2-rozhodnuti C7 bod 5 (hlášení 2026-12-09)';

type P2 = [number, number];

/** Konvexní obal bodů (u, z) – průmět konvexního kusu protaženého napříč ramenem. */
function hull(pts: P2[]): P2[] {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: P2[]) => {
    const h: P2[] = [];
    for (const p of list) {
      while (h.length > 1 && cross(h[h.length - 2]!, h[h.length - 1]!, p) <= 0) h.pop();
      h.push(p);
    }
    return h.slice(0, -1);
  };
  return [...half(s), ...half([...s].reverse())];
}

/** Svislý úsek mnohoúhelníku v poloze u (null = mimo). */
function span(poly: P2[], u: number): P2 | null {
  const zs: number[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    if ((p[0] - u) * (q[0] - u) <= 0 && p[0] !== q[0])
      zs.push(p[1] + ((u - p[0]) / (q[0] - p[0])) * (q[1] - p[1]));
  });
  return zs.length ? [Math.min(...zs), Math.max(...zs)] : null;
}

/** Spodek tělesa a počet oddělených úseků materiálu v každé poloze u (krok 5 mm). */
function profile(g: StairGeometry) {
  const run = g.layout.runs[0]!;
  const uOf = (x: number, y: number) => (x - run.start.x) * run.dir.x + (y - run.start.y) * run.dir.y;
  const polys = stairSolids(g)
    .filter((s) => !s.partId || s.partId === 'body')
    .map((s) => hull(s.faces.flat().map((p) => [uOf(p.x, p.y), p.z] as P2)));
  const end = g.layout.runs.at(-1)!;
  const uEnd = uOf(end.start.x, end.start.y) + end.treads * end.going;
  const out: { u: number; bottom: number; pieces: number }[] = [];
  for (let u = 40; u < uEnd - 40; u += 5) {
    const spans = polys
      .map((p) => span(p, u))
      .filter((s): s is P2 => !!s)
      .sort((a, b) => a[0] - b[0]);
    let pieces = 0;
    let reach = -Infinity;
    for (const [lo, hi] of spans) {
      if (lo > reach + 0.5) pieces++;
      reach = Math.max(reach, hi);
    }
    out.push({ u, bottom: spans[0]?.[0] ?? NaN, pieces });
  }
  return out;
}

function stair(assembly: string) {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight-landing',
    origin: vec(0, 0),
  });
  if (assembly) f.run('stair.setAssembly', { stairId: id, from: assembly });
  const g = stairGeometry(
    f.model,
    allStairs(f.model).find((s) => s.id === id)!,
  );
  if (typeof g === 'string') throw new Error(g);
  return g;
}

describe(`${P}: rameno a podesta jedno těleso`, () => {
  for (const asm of ['', 'zb-deska', 'zb-deska-obklad']) {
    it(`${P}: ${asm || 'výchozí typ Monolitické'} – spodní líc bez skoku (zalomení v průsečíku), materiál bez mezery`, () => {
      const prof = profile(stair(asm));
      const slope = Math.max(...prof.slice(1).map((p, i) => Math.abs(p.bottom - prof[i]!.bottom)));
      // Sklon 170/290 na kroku 5 mm dává nejvýš ~3 mm; zub byl skok ~190 mm, mezera pod obkladem 20 mm.
      expect(slope).toBeLessThan(5);
      expect(prof.filter((p) => p.pieces !== 1)).toEqual([]);
    });
  }

  it(`${P}: zalomení leží na spodním líci podesty, podesta má zadanou tloušťku 150`, () => {
    const g = stair('zb-deska');
    const l = g.layout.landings[0]!;
    const prof = profile(g);
    const flat = prof.filter((p) => Math.abs(p.bottom - (l.z - 150)) < 0.5);
    expect(flat.length).toBeGreaterThan(50);
    expect(Math.min(...prof.map((p) => p.bottom))).toBeLessThan(l.z - 150);
  });
});
