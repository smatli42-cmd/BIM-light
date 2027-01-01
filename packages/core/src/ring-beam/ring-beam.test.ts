// Akceptační list docs/navrh-podkrovi-detaily.md 5 „Co má vyjít“: věnec na zdi.
import { describe, expect, it } from 'vitest';
import { checkRingBeams } from '../check/ring-beams.ts';
import { polygonsArea } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { materialUsage } from '../material/usage.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { RING_BEAMS_SOURCE } from '../schedule/source-ring-beams.ts';
import { DEFAULT_FILTER, type ScheduleDef } from '../schedule/types.ts';
import { wallCut } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import { wallProjection } from '../section/projection.ts';
import { shapeArea } from '../solids-3d/slice.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { ringAtLevel, ringLevel } from './level.ts';

const N = 'navrh-podkrovi-detaily 5 / věnec na zdi';

/** Řez kolmo na horní zeď místnosti: u = y. */
const across = (x: number): SectionFrame => ({
  origin: { x, y: 0 },
  right: { x: 0, y: 1 },
  look: { x: -1, y: 0 },
  length: 9000,
  depth: 0,
  parts: [{ u0: -1e6, u1: 1e6, d0: 0 }],
});

function house({ type = 'Obvodová zateplená 465', w = 4000, d = 3000, height = 2750 } = {}) {
  const f = fixture();
  const ids = room(f, w, d);
  f.run('wall.setType', { wallIds: ids, typeId: f.type(type) });
  raise(f, ids, height);
  return { f, ids, top: ids[1], left: ids[0] };
}
const raise = (f: Fixture, wallIds: readonly Id[], value: number) =>
  f.run('wall.setHeight', { wallIds, height: { baseOffset: 0, top: { kind: 'height', value } } });
const ring = (f: Fixture, wallIds: readonly Id[], p: object = {}) =>
  f.run('wall.setRingBeam', { wallIds, ...p });

/** Výšky řezaných materiálů zdi: název → [spodek, vršek]. */
function levels(f: Fixture, id: Id, x = 2000) {
  const out: Record<string, [number, number]> = {};
  for (const p of wallCut(f.model, f.wall(id), across(x), null)) {
    const zs = p.shapes.flatMap((s) => s.outer.map((q) => Math.round(q.y)));
    const name = f.model.materials[p.materialId]?.name ?? '';
    const old = out[name];
    out[name] = [Math.min(...zs, old?.[0] ?? Infinity), Math.max(...zs, old?.[1] ?? -Infinity)];
  }
  return out;
}
const of = (l: Record<string, [number, number]>, name: RegExp) =>
  Object.entries(l).find(([k]) => name.test(k))?.[1];
const def: ScheduleDef = {
  ...{ id: 'x', name: 'x', source: 'ring-beams', fields: [], groupBy: [], itemize: true, sortBy: null },
  ...{ filter: DEFAULT_FILTER, minOpeningArea: 0 },
};

describe(N, () => {
  it('1, 2: zeď 2750: zdivo do 2500, věnec 2500–2750, izolace 0–2750; zvýšená na 3000 věnec posune', () => {
    const { f, top } = house();
    const typeId = f.wall(top).typeId;
    ring(f, [top]);
    const l = levels(f, top);
    expect(of(l, /Zdivo/)).toEqual([0, 2500]);
    expect(of(l, /Železobeton/)).toEqual([2500, 2750]);
    expect(of(l, /EPS/)).toEqual([0, 2750]);
    // Izolace a omítka jdou před věncem bez přerušení: jeden kus.
    expect(wallCut(f.model, f.wall(top), across(2000), null)).toHaveLength(4);
    raise(f, [top], 3000);
    expect(of(levels(f, top), /Železobeton/)).toEqual([2750, 3000]);
    expect(f.wall(top).typeId).toBe(typeId);
  });

  it('3: nadezdívka s pozednicí, věnec 200: beton 860–1060, zdivo do 860', () => {
    const { f, ids, top, left } = house({ w: 10000, d: 6000, height: 1000 });
    const e = 315;
    const [roofId] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 30, refOffset: 1200 },
      rect: { a: { x: -e, y: -e }, b: { x: 10000 + e, y: 6000 + e } },
    });
    f.run('wall.attachRoof', { wallIds: ids, roofId });
    const [typeId] = f.run('beamType.create', { width: 140, height: 140 });
    const at = { y: 6165, z: 1200 };
    f.run('beam.create', {
      ...{ storeyId: f.storeyId, typeId, role: 'wallplate', vAlign: 'top' },
      ...{ start: { x: -e, ...at }, end: { x: 10000 + e, ...at } },
    });
    const before = [top, left].map((id) => wallQuantities(f.model, f.wall(id), 0).volume);
    ring(f, ids, { height: 200 });
    const l = levels(f, top, 5000);
    expect(of(l, /Zdivo/)).toEqual([0, 860]);
    expect(of(l, /Železobeton/)).toEqual([860, 1060]);
    // Štít má věnec ve stejné výšce, v rohu se potkají; objem zdi se výměnou materiálu nemění.
    expect(ringLevel(f.model, f.wall(left))).toMatchObject({ bottom: 860, top: 1060 });
    const after = [top, left].map((id) => wallQuantities(f.model, f.wall(id), 0).volume);
    after.forEach((v, i) => expect(v).toBeCloseTo(before[i] as number, 3));
  });

  it('4: dům 10 × 6 m přes líc zdiva, věnec 250 na všech zdech: 30,8 m a 2,31 m³, zdivo o tolik menší', () => {
    const { f, ids } = house({ type: 'Zdivo 300', w: 9400, d: 5400 });
    const masonry = () =>
      ids
        .flatMap((id) => wallQuantities(f.model, f.wall(id), 0).layers)
        .filter((l) => !l.part && l.span.layer.function === 'core')
        .reduce((s, l) => s + l.volume, 0);
    const before = masonry();
    ring(f, ids);
    const rows = RING_BEAMS_SOURCE.rows(f.model, def);
    const sum = (k: string) => rows.reduce((s, r) => s + Number(r[k]), 0);
    expect(sum('length')).toBeCloseTo(30.8, 2);
    expect(sum('volume')).toBeCloseTo(2.31, 3);
    expect(rows[0]).toMatchObject({ name: 'Věnec', section: '300 × 250', material: 'Železobeton' });
    expect(before - masonry()).toBeCloseTo(2.31, 3);
  });

  it('5: okno s horní hranou 2600: upozornění na 100 mm, program nic neposune', () => {
    const { f, top } = house();
    ring(f, [top]);
    const make = { wallId: top, kind: 'through', offset: 1000, width: 1000, sill: 1000 };
    f.run('opening.create', { ...make, height: 1600 });
    const found = checkRingBeams(f.model);
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain('100 mm');
    expect(ringLevel(f.model, f.wall(top))).toMatchObject({ bottom: 2500, top: 2750 });
    f.run('opening.create', { ...make, offset: 2500, height: 1500 });
    expect(checkRingBeams(f.model)).toHaveLength(1);
  });

  it('6: věnec z trámu zůstane trámem a zeď bez věnce se nezmění', () => {
    const { f, top } = house();
    const now = JSON.stringify(wallCut(f.model, f.wall(top), across(2000), null));
    ring(f, [top]);
    ring(f, [top], { on: false });
    expect(f.wall(top)).not.toHaveProperty('ringBeam');
    expect(JSON.stringify(wallCut(f.model, f.wall(top), across(2000), null))).toBe(now);
  });

  it('3D: pás betonu v nosné vrstvě 2500–2750, objem jako ve výkazu', () => {
    const { f, top } = house();
    ring(f, [top]);
    const rc = wallSolids(f.model, f.wall(top)).filter(
      (s) => f.model.materials[s.materialId ?? '']?.name === 'Železobeton',
    );
    const slabs = rc.flatMap((s) => s.slabs);
    expect(slabs.map((s) => [s.z0, s.z1])).toEqual([[2500, 2750]]);
    const v = slabs.reduce((a, s) => a + shapeArea(s.shape) * (s.z1 - s.z0), 0) / 1e9;
    const q = wallQuantities(f.model, f.wall(top), 0).layers.find((l) => l.part === 'ring');
    expect(v).toBeCloseTo(q?.volume ?? 0, 4);
  });

  it('půdorys: beton jen v rovině, která věncem prochází', () => {
    const { f, top } = house({ height: 1100 });
    ring(f, [top]);
    const g = wallGeometry(f.model, f.wall(top));
    const core = (z: number) =>
      ringAtLevel(f.model, f.wall(top), g, z).layers.find((l) => l.span.layer.function === 'core')?.span.layer
        .materialId ?? '';
    expect(f.model.materials[core(1000)]?.name).toBe('Železobeton');
    expect(f.model.materials[core(700)]?.name).toMatch(/Zdivo/);
  });

  it('pohled: na holém zdivu má věnec spodní hranu, pod izolací vidět není; obrys zdi se nemění', () => {
    const view: SectionFrame = {
      ...across(0),
      ...{ origin: { x: -2000, y: 9000 }, right: { x: 1, y: 0 }, look: { x: 0, y: -1 }, depth: 20000 },
    };
    const edges = (type: string) => {
      const { f, top } = house({ type });
      const seen = () => wallProjection(f.model, f.wall(top), view, null);
      const plain = seen();
      ring(f, [top]);
      const now = seen();
      expect(polygonsArea(now?.shapes ?? [])).toBeCloseTo(polygonsArea(plain?.shapes ?? []), 0);
      return (now?.marks?.length ?? 0) - (plain?.marks?.length ?? 0);
    };
    expect(edges('Zdivo 300')).toBe(1);
    expect(edges('Obvodová zateplená 465')).toBe(0);
  });

  it('výška a materiál jdou změnit zvlášť; materiál věnce se počítá jako použitý', () => {
    const { f, top } = house();
    ring(f, [top], { height: 200 });
    const other = Object.values(f.model.materials).find((m) => m.name !== 'Železobeton')?.id as Id;
    const used = materialUsage(f.model, other).elements;
    ring(f, [top], { materialId: other });
    expect(f.wall(top).ringBeam).toEqual({ height: 200, materialId: other });
    expect(materialUsage(f.model, other).elements).toBeGreaterThanOrEqual(used);
    ring(f, [top], { materialId: null });
    expect(f.wall(top).ringBeam).toEqual({ height: 200 });
  });

  it('kopie zdi a vložení ze schránky nesou věnec i detail pod pozednicí', () => {
    const { f, top } = house();
    ring(f, [top], { height: 200 });
    f.run('wall.setPlateDetail', { wallIds: [top], core: 'slope' });
    const [copy] = f.run('wall.copy', {
      wallIds: [top],
      transforms: [{ kind: 'translate', vector: { x: 0, y: 5000 } }],
    });
    expect(f.wall(copy as Id)).toMatchObject({ ringBeam: { height: 200 }, plateDetail: { core: 'slope' } });
  });
});
