// Kresba a čísla stěny s výškovými pásy (docs/editor-typu-skladby.md, akceptační list 3, 4, 6, 8).
import { describe, expect, it } from 'vitest';
import { polygonsArea, unionRings } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import { wallProjection } from '../section/projection.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { bounds, height3000, materialId, plainType, plinthType, solidsM3 } from '../testing/stacked-wall.ts';
import { wallUValue } from '../wall-props/thermal.ts';
import { modelAtLevel } from './band-model.ts';
import { wallGeometryBands } from './geometry-bands.ts';
import { allWallGeometry, wallGeometry } from './geometry.ts';
import { getWall } from './queries.ts';

const DOC = 'editor-typu-skladby / pásy';
const v = (x: number, y: number) => ({ x, y });
const area = (r: readonly { x: number; y: number }[]) =>
  Math.abs(
    r.reduce((s, p, i) => {
      const q = r[(i + 1) % r.length] ?? p;
      return s + p.x * q.y - q.x * p.y;
    }, 0),
  ) / 2;
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** Stěna 4000 × 3000 podél x, vně nahoře, rovně useknuté konce (čísla bez zahnuté omítky). */
function scene(extra: Record<string, unknown> = {}) {
  const f = fixture();
  const typeId = plinthType(f);
  f.run('wallType.setWrap', { typeId, openings: 'none', ends: 'none' });
  const wall = f.line(v(0, 0), v(4000, 0), { typeId, height: height3000(f), ...extra });
  return { f, typeId, wall };
}
const layersM3 = (f: Fixture, wall: Id, material: Id) =>
  sum(
    wallQuantities(f.model, f.wall(wall), 0)
      .layers.filter((l) => l.span.layer.materialId === material)
      .map((l) => l.volume),
  );
const frame = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  sectionFrame({ points: [a, b], direction: 'left', depth: null });
/** Výšky hran mezi pásy v pohledu na stěnu od `a` k `b`. */
const edges = (f: Fixture, wall: Id, a: { x: number; y: number }, b: { x: number; y: number }) =>
  (wallProjection(f.model, f.wall(wall), frame(a, b), null)?.marks ?? []).map((m) =>
    m.points.map((q) => q.y),
  );

describe(`${DOC}: kresba a čísla podle pásů`, () => {
  it(`${DOC} 3: půdorys v 1000 ukáže hlavní pás (480), v 200 sokl (460)`, () => {
    const { f, wall } = scene();
    const depth = (cut: number) => {
      const g = allWallGeometry(f.model, f.storeyId, cut).get(wall);
      const ys = (g?.outlines ?? []).flat().map((p) => p.y);
      return Math.max(...ys) - Math.min(...ys);
    };
    expect(depth(1000)).toBeCloseTo(480, 6);
    expect(depth(200)).toBeCloseTo(460, 6);
  });

  it(`${DOC} 3: řez má zdivo přes hranici v jednom kuse, XPS do 300, izolaci od 300`, () => {
    const { f, wall } = scene();
    const cut = wallCut(f.model, f.wall(wall), frame(v(2000, -2000), v(2000, 2000)), null);
    const of = (key: string) =>
      cut.filter((c) => c.materialId === materialId(f, key)).map((c) => bounds(c.shapes));
    const [masonry, ...more] = of('masonry-ceramic');
    expect(more).toEqual([]);
    expect([masonry?.y0, masonry?.y1]).toEqual([0, 3000]);
    expect(of('insulation-xps').map((b) => [b.y0, b.y1, Math.round(b.x1 - b.x0)])).toEqual([[0, 300, 140]]);
    expect(of('insulation-eps').map((b) => [b.y0, b.y1, Math.round(b.x1 - b.x0)])).toEqual([
      [300, 3000, 160],
    ]);
  });

  it(`${DOC} 3: šrafa přes šířku pokračuje ve vrstvě slité z více pásů celou její výškou`, () => {
    const { f, wall, typeId } = scene();
    // Druhý pás se stejnou izolací jako hlavní: EPS je jeden kus 300–3000.
    f.run('wallType.addBand', { typeId, height: 500 });
    const cut = wallCut(f.model, f.wall(wall), frame(v(2000, -2000), v(2000, 2000)), null);
    const eps = cut.filter((c) => c.materialId === materialId(f, 'insulation-eps'));
    expect(eps.map((c) => [c.band.path.start.y, c.band.path.end.y])).toEqual([[300, 3000]]);
  });

  it(`${DOC} 3: pohled zvenku má v 300 vodorovnou čáru, zevnitř (stejný líc) ne`, () => {
    const { f, wall } = scene();
    expect(edges(f, wall, v(4500, 1500), v(-500, 1500))).toEqual([[300, 300]]);
    expect(edges(f, wall, v(-500, -1500), v(4500, -1500))).toEqual([]);
  });

  it(`${DOC} 3: pohled na oblouk má čáru soklu jen ze strany, kde se líc mění`, () => {
    const path = { kind: 'arc', start: v(0, 0), end: v(4000, 0), bulge: 0.3 };
    const { f, wall } = scene({ path });
    expect(edges(f, wall, v(4500, 1500), v(-500, 1500))).toEqual([[300, 300]]);
    expect(edges(f, wall, v(-500, -2500), v(4500, -2500))).toEqual([]);
    // Z boku je u tohoto oblouku vidět oběma směry i vnější líc.
    expect(edges(f, wall, v(-1500, 3000), v(-1500, -3000)).length).toBeGreaterThan(0);
  });

  it(`${DOC} 4: výkaz vrstev = 3D: izolace 1,728, XPS 0,168, zdivo 3,6 m³`, () => {
    const { f, wall } = scene();
    const solids = wallSolids(f.model, f.wall(wall));
    for (const [key, m3] of [
      ['insulation-eps', 1.728],
      ['insulation-xps', 0.168],
      ['masonry-ceramic', 3.6],
    ] as const) {
      expect(layersM3(f, wall, materialId(f, key))).toBeCloseTo(m3, 6);
      expect(solidsM3(solids, materialId(f, key))).toBeCloseTo(m3, 6);
    }
  });

  it(`${DOC} 4: U stěny je průměr pásů podle výšky`, () => {
    const { f, wall, typeId } = scene();
    const uOf = (bandIndex: number) =>
      (f.editor.query('type.thermal', { typeId, bandIndex }) as unknown as { data: { u: number } }).data.u;
    const u = wallUValue(f.model, f.wall(wall));
    expect(u).toBeCloseTo((uOf(0) * 300 + uOf(1) * 2700) / 3000, 3);
  });

  it(`${DOC} 6: roh a T se sousedy bez pásů a s jiným soklem nemá mezery ani překryvy v žádné výšce`, () => {
    const { f, wall } = scene();
    const other = plinthType(f, 'Vyšší sokl', 600);
    const corner = f.line(v(4000, 0), v(4000, -3000), {
      typeId: other,
      height: height3000(f),
      connections: [{ end: 'start', wallId: wall, at: 'ATEND' }],
    });
    const tee = f.line(v(2000, -3000), v(2000, 0), {
      height: height3000(f),
      connections: [{ end: 'end', wallId: wall, at: 'ATPATH' }],
    });
    for (const id of [wall, corner, tee])
      for (const b of wallGeometryBands(f.model, f.wall(id))) {
        const g = b.geometry;
        const layers = sum(g.layers.flatMap((l) => l.polygons.map(area)));
        // Vrstvy vyplní obrys beze zbytku.
        expect(layers).toBeCloseTo(sum(g.outlines.map(area)), 0);
      }
    expect(wallGeometryBands(f.model, f.wall(wall)).map((b) => [b.bottom, b.top])).toEqual([
      [-Infinity, 300],
      [300, 600],
      [600, Infinity],
    ]);
    // V každé výšce vyplní stěny přesně svůj půdorys: žádná mezera ani překryv.
    for (const [z, t1, t2] of [
      [100, 460, 460],
      [450, 480, 460],
      [1500, 480, 480],
    ] as const) {
      const m = modelAtLevel(f.model, z);
      const rings = [wall, corner, tee].flatMap((id) => wallGeometry(m, getWall(m, id)).outlines);
      const whole = (4000 + t2) * t1 + 3000 * t2 + 3000 * 300;
      expect(sum(rings.map(area))).toBeCloseTo(whole, 0);
      expect(polygonsArea(unionRings(rings))).toBeCloseTo(whole, 0);
    }
    for (const id of [wall, corner, tee])
      expect(wallQuantities(f.model, f.wall(id), 0).volume).toBeCloseTo(
        solidsM3(wallSolids(f.model, f.wall(id))),
        5,
      );
  });

  it(`${DOC} 6: dveře přes hranici pásů proříznou oba pásy; výkaz = 3D`, () => {
    const { f, wall } = scene();
    f.run('opening.create', { wallId: wall, offset: 1500, width: 1000, height: 2100, sill: 0 });
    const xps = materialId(f, 'insulation-xps');
    const eps = materialId(f, 'insulation-eps');
    expect(layersM3(f, wall, xps)).toBeCloseTo(3 * 0.3 * 0.14, 6);
    expect(layersM3(f, wall, eps)).toBeCloseTo((4 * 2.7 - 1.8) * 0.16, 6);
    const solids = wallSolids(f.model, f.wall(wall));
    expect(solidsM3(solids, xps)).toBeCloseTo(3 * 0.3 * 0.14, 6);
    expect(solidsM3(solids, eps)).toBeCloseTo((4 * 2.7 - 1.8) * 0.16, 6);
  });

  it(`${DOC} 6: oblouk a lichoběžník mají pásy také, výkaz = 3D`, () => {
    const arc = scene({ path: { kind: 'arc', start: v(0, 0), end: v(4000, 0), bulge: 0.3 } });
    const taper = scene({ thicknessStart: 500, thicknessEnd: 400 });
    for (const { f, wall } of [arc, taper]) {
      const bands = wallGeometryBands(f.model, f.wall(wall));
      expect(bands).toHaveLength(2);
      const q = wallQuantities(f.model, f.wall(wall), 0);
      expect(q.volume / solidsM3(wallSolids(f.model, f.wall(wall)))).toBeCloseTo(1, 3);
    }
  });

  it(`${DOC} 6: dělení stěny zachová pásy a součet objemů`, () => {
    const { f, wall } = scene();
    const before = wallQuantities(f.model, f.wall(wall), 0).volume;
    const made = f.run('wall.split', { wallId: wall, point: v(1500, 0) });
    const parts = [wall, ...made].filter((id) => f.model.elements[id]);
    expect(sum(parts.map((id) => wallQuantities(f.model, f.wall(id), 0).volume))).toBeCloseTo(before, 5);
  });

  it(`${DOC} 8: dva stejné pásy dají stejné objemy jako jeden a v pohledu žádnou čáru`, () => {
    const f = fixture();
    const typeId = plainType(f);
    const wall = f.line(v(0, 0), v(4000, 0), { typeId, height: height3000(f) });
    const one = wallQuantities(f.model, f.wall(wall), 0).volume;
    const plan = wallGeometry(f.model, f.wall(wall)).outlines;
    f.run('wallType.addBand', { typeId });
    expect(wallQuantities(f.model, f.wall(wall), 0).volume).toBeCloseTo(one, 6);
    expect(wallGeometry(f.model, f.wall(wall)).outlines).toEqual(plan);
    expect(edges(f, wall, v(4500, 1500), v(-500, 1500))).toEqual([]);
  });
});
