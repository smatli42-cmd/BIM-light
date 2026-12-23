import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { View3d } from '../view-3d/types.ts';
import { TerrainScene, terrainColors, terrainShown, TERRAIN_COLORS } from './view-3d.ts';
import type { TerrainShape } from './surface-3d.ts';

const GEOREF = { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 };
/** 40 × 40 m kolem počátku, spád 10 % k západu; ve výšce ±0,000 u počátku. */
const GRID = {
  x0: -741_620,
  y0: -1_044_020,
  step: 2,
  cols: 21,
  rows: 21,
  elevations: Array.from({ length: 441 }, (_, i) => 248 + 0.2 * (i % 21)),
  fetched: '2026-12-23',
};

function scene(house = true, georef = GEOREF) {
  const f = fixture();
  f.run('terrain.create', { grid: GRID, georef });
  if (house)
    f.run('wall.chain', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      points: [vec(-3000, -2000), vec(-3000, 2000), vec(3000, 2000), vec(3000, -2000)],
      closed: true,
    });
  const viewId = Object.keys(f.model.views3d)[0] as string;
  const view = () => f.model.views3d[viewId] as View3d;
  f.run('view3d.setTerrain', { viewId, around: null });
  const shape = () => new TerrainScene().of(f.model, view()) as TerrainShape;
  return { f, view, viewId, shape };
}

type Tri = [number, number, number][];
function tris(a: readonly number[]): Tri[] {
  const out: Tri[] = [];
  for (let i = 0; i < a.length; i += 9)
    out.push([0, 3, 6].map((k) => [a[i + k], a[i + k + 1], a[i + k + 2]] as [number, number, number]));
  return out;
}
/** Plocha průmětu do půdorysu (m²). */
const area = (a: readonly number[]) =>
  tris(a).reduce((s, [p, q, r]) => s + Math.abs((q![0] - p![0]) * (r![1] - p![1]) - (q![1] - p![1]) * (r![0] - p![0])) / 2, 0) / 1e6; // prettier-ignore
/** Objem uzavřeného tělesa ze všech trojúhelníků (m³), jen se správnou orientací. */
const volume = (...parts: (readonly number[])[]) =>
  parts.flatMap(tris).reduce((s, [p, q, r]) => s + (p![0] * (q![1] * r![2] - q![2] * r![1]) - p![1] * (q![0] * r![2] - q![2] * r![0]) + p![2] * (q![0] * r![1] - q![1] * r![0])) / 6, 0) / 1e9; // prettier-ignore

describe('navrh-teren 3.6: terén ve 3D', () => {
  it('bez terénu pohled nepočítá nic', () => {
    const f = fixture();
    const v = Object.values(f.model.views3d)[0] as View3d;
    expect(new TerrainScene().of(f.model, v)).toBeNull();
    expect(terrainShown(f.model, v)).toBe(false);
  });

  it('povrch, boky a dno tvoří uzavřené těleso se správným objemem', () => {
    const s = scene(false).shape();
    expect(area(s.top)).toBeCloseTo(1600, 3);
    // Povrch −2 až +2 m, dno 1,5 m pod nejnižším místem: průměrná výška 3,5 m.
    expect(volume(s.top, s.soil)).toBeCloseTo(1600 * 3.5, 2);
    // Hladké normály míří nahoru a proti svahu.
    const [nx, , nz] = s.normals as [number, number, number];
    expect(nz).toBeGreaterThan(0.99);
    expect(nx / nz).toBeCloseTo(-0.1, 6);
  });

  it('uvnitř domu zemina není; vynechaný obrys odpovídá stěnám', () => {
    const { shape } = scene();
    const s = shape();
    // Vnější obrys stěn 6 × 4 m rozšířený podle referenční čáry; vynechá se jen část nad podlahou domu.
    const inside = tris(s.top).filter((t) => t.every(([x, y]) => Math.abs(x) < 2900 && Math.abs(y) < 1900));
    expect(inside.every((t) => t.every((p) => p[2] <= 0.001))).toBe(true);
    expect(area(s.top)).toBeLessThan(1600 - 11);
  });

  it('okolí 25 m od domu: větší než data je celé, menší se ořízne na dům + okraj', () => {
    const { f, viewId, shape } = scene();
    const all = area(shape().top);
    f.run('view3d.setTerrain', { viewId, around: 25 });
    expect(area(shape().top)).toBeCloseTo(all, 3);
    f.run('view3d.setTerrain', { viewId, around: 5 });
    const s = shape();
    const xs = tris(s.top).flatMap((t) => t.map((p) => p[0]));
    expect(Math.min(...xs)).toBeGreaterThan(-8400);
    expect(Math.max(...xs)).toBeLessThan(8400);
  });

  it('řez a ořezový kvádr ukážou zeminu v řezu', () => {
    const { f, viewId, shape } = scene(false);
    f.run('view3d.setSectionBox', {
      viewId,
      sectionBox: { min: { x: -5000, y: -5000, z: -1000 }, max: { x: 15_000, y: 5000, z: 500 } },
    });
    const s = shape();
    const pts = [...tris(s.top), ...tris(s.soil)].flat();
    expect(Math.max(...pts.map((p) => p[2]))).toBeCloseTo(500, 3);
    expect(Math.min(...pts.map((p) => p[2]))).toBeCloseTo(-1000, 3);
    expect(Math.min(...pts.map((p) => p[0]))).toBeCloseTo(-5000, 3);
    // Vršek zeminy v rovině stropu kvádru: od x = 5 m (tam má terén 0,5 m) do 15 m.
    const cap = tris(s.soil).filter((t) => t.every((p) => Math.abs(p[2] - 500) < 0.01));
    expect(area(cap.flat(2))).toBeCloseTo(100, 2);
    expect(volume(s.top, s.soil)).toBeCloseTo(10 * (10 * 1 + 10 * 1.5), 1);
  });

  it('vrstevnice po 0,5 m nadmořské výšky, každá pátá silná', () => {
    const { shape } = scene(false, { ...GEOREF, elevationBpv: 250.2 });
    const s = shape();
    const levels = (a: readonly number[]) =>
      [...new Set(a.filter((_, i) => i % 3 === 2).map((v) => Math.round((v + 250_200) / 10) / 100))].sort(
        (p, q) => p - q,
      );
    expect(levels(s.contours)).toEqual([248, 248.5, 249, 249.5, 250.5, 251, 251.5]);
    expect(levels(s.mainContours)).toEqual([250]);
  });

  it('pozdější podklad zakryje dřívější, povrch se nezdvojí', () => {
    const { f, shape } = scene(false);
    const small = {
      ...GRID,
      x0: -741_606,
      y0: -1_044_006,
      cols: 7,
      rows: 7,
      elevations: Array(49).fill(255),
    };
    f.run('terrain.addSource', { grid: small });
    expect(area(shape().top)).toBeCloseTo(1600, 2);
  });

  it('chybějící výšky nechají díru, nespadne to', () => {
    const f = fixture();
    f.run('terrain.create', { grid: { ...GRID, elevations: GRID.elevations.map((v, i) => (i % 21 < 4 ? null : v)) }, georef: GEOREF }); // prettier-ignore
    const s = new TerrainScene().of(f.model, Object.values(f.model.views3d)[0] as View3d) as TerrainShape;
    expect(area(s.top)).toBeCloseTo(1600 - 8 * 40, 2);
    expect([...s.top, ...s.soil, ...s.normals].every(Number.isFinite)).toBe(true);
  });

  it('stejný model a pohled = tentýž objekt; přidaná deska mimo stěny tvar nemění', () => {
    const { f, view } = scene();
    const t = new TerrainScene();
    const a = t.of(f.model, view());
    expect(t.of(f.model, view())).toBe(a);
    f.run('slab.create', { storeyId: f.storeyId, typeId: Object.keys(f.model.slabTypes)[0], rect: { a: { x: 1000, y: 1000 }, b: { x: 2000, y: 2000 } }, topOffset: 3000 }); // prettier-ignore
    expect(t.of(f.model, view())).toBe(a);
    f.run('project.setGeoreference', { ...GEOREF, elevationBpv: 250.5 });
    expect(t.of(f.model, view())).not.toBe(a);
  });

  it('vrstva Terén a skrytí v pohledu terén zhasnou; barva jde přepsat', () => {
    const { f, view } = scene(false);
    expect(terrainColors(f.model, view(), false)).toMatchObject({
      surface: TERRAIN_COLORS.surface,
      opacity: 1,
    });
    const v = { ...view(), hiddenElements: [f.model.site!.terrain!.id] };
    expect(terrainShown(f.model, view())).toBe(true);
    expect(terrainShown(f.model, v)).toBe(false);
  });
});
