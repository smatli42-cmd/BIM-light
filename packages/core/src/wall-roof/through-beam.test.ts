// Trám nebo kaslík skrz zeď: otvor je jen v jeho průřezu, zdivo nad ním pokračuje (nález z praxe 31. 12. 2026).
import { describe, expect, it } from 'vitest';
import { solvedBoxes } from '../beam-box/solve.ts';
import { polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { sectionFrame } from '../section/frame.ts';
import { drawSection } from '../section/index.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { wallProjection } from '../section/projection.ts';
import { wallSolids } from '../solids-3d/index.ts';
import { throughBeam, THROUGH } from '../testing/through-beam.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallFootprint, wallLayerPrisms } from './attach.ts';
import { wallRoofSplit } from './plan.ts';
import { prismCut } from './section.ts';
import { wallGeometry } from '../wall/geometry.ts';

const { bottom, height, width, thick, y } = THROUGH;
const P = 'nález z praxe 31. 12. / trám skrz zeď';

/** Řez podél zdi jejím středem. */
const along = sectionFrame({
  points: [
    { x: 5000, y: 0 },
    { x: 5000, y: 8000 },
  ],
  direction: 'left',
  depth: null,
});
type House = ReturnType<typeof throughBeam>;
const wallOf = (h: House) => h.f.wall(h.wallId);
function cutOf(h: House): PlanePolygon[] {
  const w = wallOf(h);
  const { bottom: z0, flatTop } = wallHeight(h.f.model, w);
  return prismCut(wallLayerPrisms(h.f.model, w, [wallFootprint(h.f.model, w)], z0, flatTop) ?? [], along);
}
const holesOf = (ps: readonly PlanePolygon[]) => ps.flatMap((p) => p.holes);
const box = (r: readonly Vec2[]) => {
  const [xs, ys] = [r.map((p) => p.x), r.map((p) => p.y)];
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => Math.round(v));
};
const own = [y - width / 2, y + width / 2, bottom, bottom + height];

describe(P, () => {
  it('řez podél zdi: otvor má přesně průřez trámu, zdivo nad ním jde až ke střeše', () => {
    const [free, cut] = [cutOf(throughBeam(false)), cutOf(throughBeam(true))];
    expect(cut).toHaveLength(1);
    expect(holesOf(cut).map(box)).toEqual([own]);
    expect(polygonsArea(free) - polygonsArea(cut)).toBeCloseTo(width * height, 0);
  });

  it('objem zdi ve výkazu je menší jen o trám', () => {
    const volume = (h: House) => wallQuantities(h.f.model, wallOf(h), 0).volume;
    expect(volume(throughBeam(false)) - volume(throughBeam(true))).toBeCloseTo(
      (width * height * thick) / 1e9,
      4,
    );
  });

  it('pohled na zeď: díra jen v průřezu trámu', () => {
    const h = throughBeam(true);
    const front = sectionFrame({
      points: [
        { x: 2000, y: 0 },
        { x: 2000, y: 8000 },
      ],
      direction: 'right',
      depth: null,
    });
    const seen = wallProjection(h.f.model, wallOf(h), front, null);
    expect(holesOf(seen?.shapes ?? [])).toHaveLength(1);
    expect(box(holesOf(seen?.shapes ?? [])[0] ?? []).slice(2)).toEqual([bottom, bottom + height]);
  });

  it('3D: objem tělesa je menší jen o trám, hrany otvoru jsou v jeho průřezu', () => {
    const volume = (h: House) => wallSolids(h.f.model, wallOf(h)).reduce((a, s) => a + solidVolume(s), 0);
    const gone = volume(throughBeam(false)) - volume(throughBeam(true));
    expect(gone / (width * height * thick)).toBeCloseTo(1, 2);
  });

  it('půdorys v rovině nad trámem řeže zeď celou, v rovině trámu ji vynechá', () => {
    const area = (x: { outlines: readonly (readonly Vec2[])[] } | null | undefined) =>
      polygonsArea((x?.outlines ?? []).map((o) => ({ outer: [...o], holes: [] })));
    const at = (h: House, z: number) =>
      wallRoofSplit(h.f.model, wallOf(h), wallGeometry(h.f.model, wallOf(h)), z);
    const [free, own_] = [throughBeam(false), throughBeam(true)];
    const [over, middle] = [bottom + height + 50, bottom + height / 2];
    expect(area(at(own_, over)?.cut)).toBeCloseTo(area(at(free, over)?.cut), 0);
    // Zdivo pod trámem se nad ním podruhé nekreslí.
    expect(area(at(own_, over)?.below)).toBeCloseTo(area(at(free, over)?.below), 0);
    expect(area(at(free, middle)?.cut) - area(at(own_, middle)?.cut)).toBeCloseTo(width * thick, 0);
  });

  it('kaslík: otvor je průřez kaslíku a trámu, nad ním zdivo pokračuje', () => {
    const h = throughBeam(true);
    const beamId = h.beamId as string;
    h.f.run('slab.create', {
      ...{ storeyId: h.f.storeyId, typeId: h.ceilingType, topOffset: bottom + 100 + 214 },
      rect: { a: { x: 0, y: 2500 }, b: { x: 10000, y: 5500 } },
    });
    h.f.run('beamBox.create', { beamIds: [beamId] });
    const [b] = solvedBoxes(h.f.model);
    const span = b?.spans[0];
    if (!b || !span) throw new Error('kaslík nejde spočítat');
    const cut = cutOf(h);
    const [hole = []] = holesOf(cut);
    const wide = span.right.x - span.left.x;
    expect(holesOf(cut)).toHaveLength(1);
    const [y0 = 0, y1 = 0, z0, z1] = box(hole);
    expect([y1 - y0, z0, z1]).toEqual([Math.round(wide), Math.round(b.bottom), bottom + height]);
    // Nad podhledem už jen trám.
    const top = Math.max(span.left.top, span.right.top);
    expect(polygonsArea([{ outer: hole, holes: [] }])).toBeCloseTo(
      wide * (top - b.bottom) + width * (bottom + height - top),
      -1,
    );
  });

  it('trám těsně pod střechou leží na koruně: zbytek zdiva nižší než 100 mm nad ním nevznikne', () => {
    const raised = (dz: number) => {
      const h = throughBeam(true);
      h.f.run('beam.move', { beamIds: [h.beamId], vector: { x: 0, y: 0, z: dz } });
      const w = wallOf(h);
      const { bottom: z0, flatTop, roofTop } = wallHeight(h.f.model, w);
      const prisms = wallLayerPrisms(h.f.model, w, [wallFootprint(h.f.model, w)], z0, flatTop) ?? [];
      return { over: prisms.some((p) => p.raised), ridge: roofTop?.max ?? 0 };
    };
    const { ridge } = raised(0);
    const under = (gap: number) => raised(ridge - gap - bottom - height).over;
    expect([110, 200].map(under)).toEqual([true, true]);
    expect([90, 5].map(under)).toEqual([false, false]);
  });

  it('výkres řezu podél zdi: zeď je nad trámem i v kresbě řezu', () => {
    const h = throughBeam(true);
    const x = 5000;
    h.f.run('section.create', { start: { x, y: -500 }, end: { x, y: 8500 }, name: 'Podél zdi' });
    const s = Object.values(h.f.model.sections).find((q) => q.name === 'Podél zdi')!;
    const inside = (z: number, r: readonly Vec2[]) => pointInPolygon({ x: 500 + y, y: z }, r);
    const at = (z: number) =>
      drawSection(h.f.model, s.id).primitives.some(
        (p) =>
          (p.kind === 'fill' || p.kind === 'hatch') &&
          p.source.elementId === h.wallId &&
          inside(z, p.polygon),
      );
    expect([bottom - 50, bottom + height / 2, bottom + height + 100].map(at)).toEqual([true, false, true]);
  });
});

type Solid = ReturnType<typeof wallSolids>[number];
function solidVolume(s: Solid): number {
  const flat = s.slabs.reduce(
    (a, x) =>
      a +
      (x.z1 - x.z0) *
        x.shape.reduce((q, poly) => {
          const [outer = [], ...holes] = poly.map((r) => r.map(([px, py]) => ({ x: px, y: py })));
          return q + polygonsArea([{ outer: outer.slice(0, -1), holes: holes.map((r) => r.slice(0, -1)) }]);
        }, 0),
    0,
  );
  const m = s.mesh ?? [];
  let v = 0;
  for (let i = 0; i < m.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = m.slice(i, i + 9) as number[] as [number, number, number, number, number, number, number, number, number]; // prettier-ignore
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return flat + Math.abs(v);
}
