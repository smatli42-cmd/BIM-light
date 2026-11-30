import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { openingCutters, openingCuts3d } from '../opening/cutters.ts';
import { openingEdgePath } from '../opening/edges.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { fixture } from '../testing/fixture.ts';
import { wallSection } from '../wall/queries.ts';
import { fillPlanSlice } from './cut.ts';
import { bodyPoint, fillPlace, planRing } from './place.ts';

/** Oblouková stěna 300 mm (střed 0,0, poloměr osy 3000) a okno v ní. */
function arcSetup(template = 'okno-1k', jambs?: 'radial' | 'parallel') {
  const f = fixture();
  const [w] = f.run('wall.create', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    path: { kind: 'arc', start: vec(3000, 0), end: vec(-3000, 0), bulge: 1 },
  });
  const [o] = f.run('window.place', { wallId: w, template, offset: 3000, openSide: 'ref' });
  setFaces(f, w as string);
  if (jambs) f.run('opening.update', { openingIds: [o], jambs });
  return { f, w: w as string, o: o as string, op: () => f.model.openings[o as string]! };
}

const r = (p: Vec2) => Math.hypot(p.x, p.y);
/** Poloměry líců stěny (z offsetů líců v řezu stěny). */
let faceRadii: number[] = [];
function setFaces(f: ReturnType<typeof fixture>, wallId: string) {
  const faces = wallSection(f.model, f.wall(wallId)).faces;
  faceRadii = [faces.ref, faces.opp].map((o) => 3000 - o); // oblouk proti směru hodin, normála do středu
}

/** Největší odchylka od líce oblouku po hranách obrysu (vzorkuje i středy hran – tětivy). */
function faceError(poly: readonly Vec2[], tol = 1.5): number {
  let worst = 0;
  let found = 0;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const ra = r(a);
    const rb = r(b);
    // Hrana po líci = oba konce u stejného poloměru líce.
    const face = faceRadii.find((R) => Math.abs(ra - R) < tol && Math.abs(rb - R) < tol);
    if (face === undefined) return;
    found++;
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    worst = Math.max(worst, Math.abs(r(m) - (ra + rb) / 2)); // průhyb tětivy
  });
  expect(found).toBeGreaterThan(4); // líce jsou rozdělené na krátké úseky
  return worst;
}

describe('připomínka uživatele 2026-11-30 (okna 2): otvor v obloukové stěně není zubatý', () => {
  it('rozhodnutí základ 23: výřez okna s ostěním sleduje oblouk líce (tětivy do 1 mm), ne tětivu přes šířku', () => {
    const { f, op } = arcSetup();
    const t = op().fill!.typeId;
    f.run('windowType.update', {
      typeId: t,
      placement: { ref: 'exterior', offset: 60 },
      reveals: { exterior: { kind: 'rebate', width: 50, depth: 60, top: false } },
    });
    const cut = openingCutters(f.model, op(), f.wall(op().hostId));
    expect(cut.length).toBeGreaterThan(0);
    for (const c of cut) expect(faceError(c.footprint)).toBeLessThan(1);
    const slice = fillPlanSlice(f.model, op(), 1500)!;
    expect(faceError(planRing(slice.place, slice.poly))).toBeLessThan(1);
  });

  it('základ 23: běžný otvor – ostění radiálně (hrana míří do středu oblouku)', () => {
    const { f, op } = arcSetup();
    const e = openingEdgePath(f.model, op(), 'start');
    const cross = e.start.x * e.end.y - e.start.y * e.end.x;
    expect(Math.abs(cross) / (r(e.start) * r(e.end))).toBeLessThan(1e-9);
    expect(faceError(openingFootprint(f.model, op(), f.wall(op().hostId)))).toBeLessThan(1);
  });

  it('základ 23: ostění rovnoběžně (volba otvoru) – obě hrany rovnoběžné s osou otvoru', () => {
    const { f, op } = arcSetup('okno-1k', 'parallel');
    const a = openingEdgePath(f.model, op(), 'start');
    const b = openingEdgePath(f.model, op(), 'end');
    const d = (e: typeof a) => {
      const v = { x: e.end.x - e.start.x, y: e.end.y - e.start.y };
      const l = Math.hypot(v.x, v.y);
      return { x: v.x / l, y: v.y / l };
    };
    const [da, db] = [d(a), d(b)];
    expect(Math.abs(da.x * db.y - da.y * db.x)).toBeLessThan(1e-9);
    // Konce hran leží na lících.
    for (const p of [a.start, a.end, b.start, b.end])
      expect(Math.min(...faceRadii.map((R) => Math.abs(r(p) - R)))).toBeLessThan(1e-6);
    expect(faceError(openingFootprint(f.model, op(), f.wall(op().hostId)))).toBeLessThan(1);
  });

  it('Archicad: okno v oblouku je rovné – tělo na tětivě, rám nezajede do ostění', () => {
    const { f, op } = arcSetup();
    const p = fillPlace(f.model, op())!;
    const pts = [0, 300, 600, 900].map((x) => bodyPoint(p, x, p.frameDepth));
    // Body těla leží na přímce.
    const [a, b] = [pts[0]!, pts[3]!];
    for (const q of pts) {
      const c = (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x);
      expect(Math.abs(c) / Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(1e-6);
    }
  });

  it('3D: okno s obloukem – stěna se vyřízne obdélníkem a kouty vrátí výplně s přesnou křivkou', () => {
    const { f, op } = arcSetup('okno-oblouk');
    const cuts = openingCuts3d(f.model, op(), f.wall(op().hostId));
    // Jeden hranol přes celou výšku místo schodů po pásech.
    expect(cuts.cutters).toHaveLength(1);
    expect(cuts.fillers.length).toBeGreaterThan(0);
    const zs = cuts.fillers.flatMap((x) => x.mesh.filter((_, i) => i % 3 === 2));
    const lv = op().sill + 0; // spodek stěny je 0
    expect(Math.min(...zs)).toBeGreaterThanOrEqual(lv - 1e-6);
  });
});
