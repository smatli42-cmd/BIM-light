// Konec vyšší stěny nad korunou nižší napojené stěny: díly v jedné přímce a stěna, která nad nižší stojí
// (nálezy ze skutečného projektu 2026-12-31, docs/STAV-napojeni.md body 15 a 16). Míry jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { signedArea } from '../junction/half-plane.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { wallCut } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { allWallGeometry } from './geometry.ts';
import { wallGeometryBands } from './geometry-bands.ts';

const D = 'STAV-napojeni 15 / díly v přímce';
const V = 'STAV-napojeni 16 / stěna nad nižší stěnou';

const height = (f: Fixture, value: number, baseOffset = 0) => ({
  baseStoreyId: f.storeyId,
  baseOffset,
  top: { kind: 'height', value },
});
const setHeight = (f: Fixture, id: Id, value: number) =>
  f.run('wall.setHeight', { wallIds: [id], height: { baseOffset: 0, top: { kind: 'height', value } } });

/** Rozsah stěny v ose x nebo y ve výšce `z`. */
function span(f: Fixture, id: Id, z: number, axis: 'x' | 'y'): [number, number] {
  const band = wallGeometryBands(f.model, f.wall(id)).find((b) => b.bottom < z && z < b.top);
  const v = band?.geometry.outlines.flat().map((p) => Math.round(p[axis])) ?? [];
  return [Math.min(...v), Math.max(...v)];
}
/** Krajní souřadnice těles 3D. */
const solidMax = (f: Fixture, id: Id, axis: 'x' | 'y') =>
  Math.round(
    Math.max(
      ...wallSolids(f.model, f.wall(id)).flatMap((s) =>
        s.slabs.flatMap((b) => b.shape.flat(2).map((q) => q[axis === 'x' ? 0 : 1])),
      ),
    ),
  );
const volume = (f: Fixture, id: Id) => wallQuantities(f.model, f.wall(id), 0).volume;

/** Řez podél osy x v rovině y, u = x. */
const along = (y: number): SectionFrame => ({
  origin: vec(0, y),
  right: vec(1, 0),
  look: vec(0, 1),
  length: 12000,
  depth: 0,
  parts: [{ u0: -1e6, u1: 1e6, d0: 0 }],
});
const cutRight = (f: Fixture, id: Id, y: number, z: number) =>
  Math.round(
    Math.max(
      ...wallCut(f.model, f.wall(id), along(y), null).flatMap((p) =>
        p.shapes.flatMap((s) => (Math.max(...s.outer.map((q) => q.y)) > z ? s.outer.map((q) => q.x) : [])),
      ),
    ),
  );

/** Zeď 8 m rozdělená ve 3 m; levý díl vyšší než pravý. */
function split() {
  const f = fixture();
  const a = f.line(vec(0, 0), vec(8000, 0), { height: height(f, 2600) });
  const [b] = f.run('wall.split', { wallId: a, point: vec(3000, 0) }) as [Id];
  return { f, a, b };
}

describe(D, () => {
  it(`${D}: vyšší díl rozdělené stěny končí v místě dělení i nad korunou nižšího`, () => {
    const { f, a, b } = split();
    setHeight(f, a, 4000);
    expect(span(f, a, 1000, 'x')).toEqual([0, 3000]);
    expect(span(f, a, 3500, 'x')).toEqual([0, 3000]);
    expect(span(f, b, 1000, 'x')).toEqual([3000, 8000]);
    expect(solidMax(f, a, 'x')).toBe(3000);
    expect(cutRight(f, a, 150, 3000)).toBe(3000);
    expect(allWallGeometry(f.model, f.storeyId, 3500).get(a)?.faces.ref.end.x).toBeCloseTo(3000, 3);
    expect(volume(f, a)).toBeCloseTo(3 * 0.3 * 4, 3);
  });

  it(`${D}: díl pod rovným stropem vedle dílu pod šikminou nevyčnívá střechou`, () => {
    const { f, a, b } = split();
    const typeId = Object.values(f.model.roofTypes)[0]?.id;
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId,
      rect: { a: vec(-4000, -4000), b: vec(8500, 4000) },
      shape: 'shed',
      slope: 15,
      refOffset: 1200,
    });
    f.run('wall.attachRoof', { wallIds: [b], roofId });
    setHeight(f, a, 6500);
    const top = wallGeometryBands(f.model, f.wall(a)).at(-1);
    expect(top?.absent).toEqual([b]);
    expect(span(f, a, 6400, 'x')).toEqual([0, 3000]);
  });

  it(`${D}: mírně zalomené díly – konec nad nižším jen dokryje roh`, () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(3000, 0), { height: height(f, 4000) });
    const b = f.line(vec(3000, 0), vec(7000, -700), {
      height: height(f, 2600),
      connections: [{ end: 'start', wallId: a, at: 'ATEND' }],
    });
    expect(b).toBeTruthy();
    const [, x] = span(f, a, 3500, 'x');
    expect(x).toBeGreaterThanOrEqual(3000);
    // Tloušťka 300 × tg poloviny odchylky (10°).
    expect(x).toBeLessThan(3030);
  });

  it(`${D}: uzel tří stěn – vyšší díl průběžné stěny končí v uzlu, i když je nižší i příčka`, () => {
    const { f, a } = split();
    const c = f.line(vec(3000, 0), vec(3000, -4000), {
      height: height(f, 2600),
      connections: [{ end: 'start', wallId: a, at: 'ATEND' }],
    });
    expect(c).toBeTruthy();
    setHeight(f, a, 4000);
    expect(span(f, a, 3500, 'x')).toEqual([0, 3000]);
  });
});

/**
 * Nízká obvodová zeď 465 (líc uvnitř y = 0, venku y = −465, výška 1000), nad ní zeď vikýře 300 a příčka zevnitř,
 * která na nízkou zeď navazuje a je vysoká 2600. `inner` = vnitřní líc vyšší zdi.
 */
function dormerWall(inner = -165, from = 0, extra: Record<string, unknown> = {}) {
  const f = fixture();
  const low = f.line(vec(8000, 0), vec(0, 0), {
    typeId: f.type('Obvodová zateplená 465'),
    height: height(f, 1000),
  });
  const high = f.line(vec(6000, inner), vec(from, inner), { height: height(f, 2200, 1000) });
  const part = f.line(vec(3000, 3000), vec(3000, 0), {
    typeId: f.type('Příčka 125'),
    height: height(f, 2600),
    connections: [{ end: 'end', wallId: low, at: 'ATPATH' }],
    ...extra,
  });
  return { f, low, high, part };
}

describe(V, () => {
  it(`${V}: ukázka má nízkou zeď i vyšší zeď na svém místě`, () => {
    const { f, low, high } = dormerWall();
    expect(span(f, low, 500, 'y')).toEqual([-465, 0]);
    expect(span(f, high, 2000, 'y')).toEqual([-465, -165]);
  });

  it(`${V}: nad nízkou zdí končí příčka u líce vyšší zdi (řez, 3D, půdorys, objem)`, () => {
    const { f, part } = dormerWall();
    expect(span(f, part, 2000, 'y')[0]).toBe(-165);
    const low = Math.min(
      ...wallSolids(f.model, f.wall(part)).flatMap((s) =>
        s.slabs.filter((b) => b.z1 > 1001).flatMap((b) => b.shape.flat(2).map((q) => q[1])),
      ),
    );
    expect(Math.round(low)).toBe(-165);
    const plan = allWallGeometry(f.model, f.storeyId, 1500).get(part);
    expect(Math.min(...(plan?.outline.map((p) => p.y) ?? []))).toBeCloseTo(-165, 3);
    // Nad korunou nízké zdi: 3,165 m × 0,125 × 1,6 m.
    const upper = wallGeometryBands(f.model, f.wall(part)).at(-1);
    const area = upper?.geometry.outlines.reduce((s, p) => s + Math.abs(signedArea(p)), 0) ?? 0;
    expect(area / 1e6).toBeCloseTo(3.165 * 0.125, 3);
  });

  it(`${V}: vyšší zeď odsazená dovnitř zastaví příčku dřív než líc nízké zdi`, () => {
    const { f, part } = dormerWall(100);
    expect(span(f, part, 2000, 'y')[0]).toBe(100);
    expect(span(f, part, 500, 'y')[0]).toBeLessThanOrEqual(0);
  });

  it(`${V}: nad vyšší zdí jde příčka zase na vzdálený líc nízké zdi`, () => {
    const { f, part } = dormerWall();
    setHeight(f, part, 4000);
    expect(span(f, part, 2000, 'y')[0]).toBe(-165);
    expect(span(f, part, 3800, 'y')[0]).toBe(-465);
  });

  it(`${V}: vyšší zeď, která nad napojením nestojí, příčku nezastaví`, () => {
    const { f, part } = dormerWall(-165, 4000);
    expect(span(f, part, 2000, 'y')[0]).toBe(-465);
  });

  it(`${V}: posun vyšší zdi posune i konec příčky`, () => {
    const { f, high, part } = dormerWall();
    expect(span(f, part, 2000, 'y')[0]).toBe(-165);
    f.run('wall.move', { wallIds: [high], vector: vec(0, 50) });
    expect(span(f, part, 2000, 'y')[0]).toBe(-115);
  });

  it(`${V}: roh s nízkou zdí – konec stěny u líce zdi, která nad ní stojí`, () => {
    const f = fixture();
    const low = f.line(vec(8000, 0), vec(0, 0), { height: height(f, 1000) });
    f.line(vec(8000, -100), vec(-300, -100), { height: height(f, 2200, 1000) });
    const side = f.line(vec(0, 0), vec(0, 5000), {
      height: height(f, 2600),
      connections: [{ end: 'start', wallId: low, at: 'ATEND' }],
    });
    expect(span(f, side, 2000, 'y')[0]).toBe(-100);
  });
});

/** Zkouška podkroví 1. 1. 2027, body 3 a 9: zdivo čela vikýře končí pod pozednicí, izolace a omítka jdou o 130 výš. */
describe('zkouška podkroví 3, 9 / příčka končí na vnitřním líci čela i nad jeho zdivem', () => {
  const raisedType = (f: Fixture) => {
    const src = f.model.wallTypes[f.type('Obvodová zateplená 465')];
    const layers = src?.bands[0]?.layers ?? [];
    const [id] = f.run('wallType.duplicate', { typeId: src?.id, name: 'Čelo vikýře' }) as [Id];
    layers.forEach((l, layerIndex) => {
      if (l.function !== 'core') f.run('wallType.updateLayer', { typeId: id, layerIndex, extendTop: 130 });
    });
    return id;
  };

  it('příčka o 130 vyšší než zdivo čela: po celé výšce končí u líce', () => {
    const f = fixture();
    const front = f.line(vec(6000, 0), vec(0, 0), { typeId: raisedType(f), height: height(f, 2470) });
    const part = f.line(vec(3000, 3000), vec(3000, 0), {
      typeId: f.type('Příčka 125'),
      height: height(f, 2600),
      connections: [{ end: 'end', wallId: front, at: 'ATPATH' }],
    });
    expect(span(f, front, 1000, 'y')).toEqual([-465, 0]);
    const low = span(f, part, 1000, 'y')[0];
    expect(low).toBeGreaterThanOrEqual(-15);
    expect(span(f, part, 2550, 'y')[0]).toBe(low);
    expect(volume(f, part)).toBeCloseTo((3 - low / 1000) * 0.125 * 2.6, 2);
    setHeight(f, part, 3000);
    expect(span(f, part, 2900, 'y')[0]).toBe(-465);
  });

  it('příčka napojená na nízkou obvodovou zeď: nad zdivem čela vikýře, které na ní stojí, končí u jeho líce', () => {
    const { f, high, part } = dormerWall();
    f.run('wall.setType', { wallIds: [high], typeId: raisedType(f) });
    f.run('wall.setHeight', {
      wallIds: [high],
      height: { baseOffset: 1000, top: { kind: 'height', value: 1470 } },
    });
    expect(span(f, part, 2000, 'y')[0]).toBe(span(f, high, 2000, 'y')[1]);
    expect(span(f, part, 2550, 'y')[0]).toBe(span(f, high, 2000, 'y')[1]);
  });
});

/** Report ze skutečného projektu, bod 3: boční zeď vikýře v rohu s čelem, jehož zdivo končí pod pozednicí. */
describe('nálezy z praxe 1. 1. 2027 / 3: boční zeď vikýře v rohu končí u líce čela i nad jeho zdivem', () => {
  const TYPE = 'Obvodová zateplená 465';
  /** Čelo 465 (líc y = 0, venku −465) se zdivem 2470 a vrstvami o `up` výš, bok stejné skladby pod pultovou střechou. */
  function corner(up = 232, roofed = true) {
    const f = fixture();
    const src = f.model.wallTypes[f.type(TYPE)];
    const [typeId] = f.run('wallType.duplicate', { typeId: src?.id, name: 'Čelo vikýře' }) as [Id];
    src?.bands[0]?.layers.forEach((l, layerIndex) => {
      if (l.function !== 'core' && up) f.run('wallType.updateLayer', { typeId, layerIndex, extendTop: up });
    });
    const front = f.line(vec(6000, 0), vec(0, 0), { typeId, height: height(f, 2470) });
    const side = f.line(vec(0, 0), vec(0, 5000), {
      typeId: f.type(TYPE),
      height: height(f, 3000),
      connections: [{ end: 'start', wallId: front, at: 'ATEND' }],
    });
    if (roofed) {
      const [roofId] = f.run('roof.create', {
        ...{
          storeyId: f.storeyId,
          typeId: Object.values(f.model.roofTypes)[0]?.id,
          shape: 'shed',
          slope: 7.7,
        },
        ...{ rect: { a: vec(-500, -500), b: vec(6500, 6000) }, refOffset: 2600 },
      });
      f.run('wall.attachRoof', { wallIds: [side], roofId });
    }
    return { f, front, side };
  }
  const bandAt = (f: Fixture, id: Id, z: number) =>
    wallGeometryBands(f.model, f.wall(id)).find((b) => b.bottom < z && z < b.top)!.geometry;
  /** Krajní y nosné vrstvy. */
  const coreMin = (f: Fixture, id: Id, z: number) =>
    Math.min(
      ...bandAt(f, id, z)
        .layers.filter((l) => l.span.layer.function === 'core')
        .flatMap((l) => l.polygons.flat().map((p) => Math.round(p.y))),
    );

  it.each([true, false])(
    'zdivo boku nad zdivem čela končí u jeho vnitřního líce (pod střechou %s)',
    (roofed) => {
      const { f, side } = corner(232, roofed);
      expect(coreMin(f, side, 1000)).toBeLessThan(-100);
      expect(coreMin(f, side, 2600)).toBeGreaterThanOrEqual(-15);
      expect(coreMin(f, side, 2600)).toBeLessThanOrEqual(0);
    },
  );

  it('izolace a obklad se v rohu potkají stejně jako pod ním: nic se nekryje a nic nechybí', () => {
    const { f, front, side } = corner();
    const outer = (z: number) =>
      bandAt(f, side, z)
        .layers.filter((l) => l.span.layer.function !== 'core')
        .map((l) => l.polygons);
    expect(outer(2600)).toEqual(outer(1000));
    expect(bandAt(f, front, 2600).layers).toEqual(bandAt(f, front, 1000).layers);
  });

  it('řez podél boku jeho zdivem: nad zdivem čela nejde za vnitřní líc', () => {
    const { f, side } = corner();
    const frame = { ...along(0), origin: vec(200, -1000), right: vec(0, 1), look: vec(-1, 0) };
    const x = bandAt(f, side, 1000)
      .layers.find((l) => l.span.layer.function === 'core')!
      .polygons.flat();
    const mid = (Math.min(...x.map((p) => p.x)) + Math.max(...x.map((p) => p.x))) / 2;
    const parts = wallCut(f.model, f.wall(side), { ...frame, origin: vec(mid, -1000) }, null);
    const high = parts.flatMap((p) => p.shapes.flatMap((s) => s.outer)).filter((q) => q.y > 2480);
    expect(high.length).toBeGreaterThan(0);
    expect(Math.min(...high.map((q) => q.x))).toBeGreaterThanOrEqual(1000 - 15);
  });

  it('nad vytaženými vrstvami a u čela bez nich platí dosavadní chování (štít nad nižší zdí)', () => {
    const high = corner();
    expect(span(high.f, high.side, 2760, 'y')[0]).toBe(-465);
    const flat = corner(0);
    expect(coreMin(flat.f, flat.side, 2600)).toBe(-465);
  });
});
