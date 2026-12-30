// Terén v řezu a pohledu (navrh-teren T1b, body 3–5) a jeho souběh se základy.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../../drawing/primitives.ts';
import { vec, type Vec2 } from '../../geometry/index.ts';
import { atFrame, effectiveFrame } from '../../section/frame.ts';
import { drawSection } from '../../section/draw.ts';
import { fixture } from '../../testing/fixture.ts';
import { pointInPolygon } from '../../selection/pick.ts';
import { heightAtLocal } from '../height.ts';
import { houseShape } from '../house-place.ts';
import { groundZ } from './ground-z.ts';
import { TERRAIN_ROLE } from './look.ts';

const GEOREF = { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 25, elevationBpv: 250 };
const [N, STEP] = [41, 2];
/** Kopec 80 × 80 m: spád 12 % a vlny; ve středu asi 0,4 m pod ±0,000. */
const HILL = {
  x0: -741_640,
  y0: -1_044_040,
  step: STEP,
  cols: N,
  rows: N,
  elevations: Array.from({ length: N * N }, (_, i) => {
    const [x, y] = [(i % N) * STEP - 40, Math.floor(i / N) * STEP - 40];
    return Math.round((249.6 + 0.12 * x + 0.5 * Math.sin(x / 6) * Math.cos(y / 5)) * 100) / 100;
  }),
  fetched: '2026-12-24',
};

type Kind = 'section' | 'elevation';
function scene(o: { cellar?: boolean; founded?: boolean; terrain?: boolean } = {}) {
  const f = fixture();
  const rect = (storeyId: string, a: Vec2, b: Vec2) =>
    f.run('wall.rectangle', { storeyId, typeId: f.type('Zdivo 300'), a, b });
  rect(f.storeyId, vec(0, 0), vec(10_000, 8000));
  if (o.cellar) {
    const buildingId = Object.keys(f.model.buildings)[0];
    const [cellar] = f.run('storey.create', { buildingId, name: '1.PP', elevation: -2800, height: 2800 });
    rect(cellar as string, vec(0, 0), vec(5000, 8000));
  }
  if (o.founded) f.run('foundation.createUnderWalls', { bottom: -1300 });
  if (o.terrain !== false) f.run('terrain.create', { grid: HILL, georef: GEOREF });
  const draw = (kind: Kind, start: Vec2, end: Vec2) => {
    const [id] = f.run('section.create', { kind, start, end, scale: 50, styleId: f.style('Projekt') }) as [
      string,
    ];
    const s = f.model.sections[id]!;
    return { s, frame: effectiveFrame(f.model.sectionPresets, s), all: drawSection(f.model, id).primitives };
  };
  const at = (p: Vec2) => heightAtLocal(f.model.site!.terrain!, f.model.project.georef, p) as number;
  return { f, draw, at };
}
type Of<K> = Extract<Primitive, { kind: K }>;
const lines = (all: readonly Primitive[], role: string) =>
  all.filter((p): p is Of<'line'> => p.kind === 'line' && p.source.role === role);
const soil = (all: readonly Primitive[]) =>
  all.filter((p): p is Of<'hatch'> => p.kind === 'hatch' && p.source.role === TERRAIN_ROLE.soil);
/** Body na čárách po ~100 mm. */
const along = (ls: readonly Of<'line'>[]): Vec2[] =>
  ls.flatMap((l) =>
    l.points.slice(1).flatMap((b, i) => {
      const a = l.points[i] as Vec2;
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 100) || 1;
      return Array.from({ length: n + 1 }, (_, k) => vec(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n)); // prettier-ignore
    }),
  );

describe('navrh-teren T1b 3–4: terén v řezu', () => {
  it('navrh-teren T1b 3: čára terénu je v každém bodě do 1 mm od výšky, kterou vrátí dotaz', () => {
    const { draw, at } = scene();
    const { all, frame } = draw('section', vec(-14_000, 1500), vec(23_000, 6100));
    const pts = along([...lines(all, TERRAIN_ROLE.line), ...lines(all, TERRAIN_ROLE.through)]);
    expect(pts.length).toBeGreaterThan(300);
    for (const p of pts) expect(Math.abs(p.y - at(atFrame(frame, p.x, 0)))).toBeLessThan(1);
    // Čára jde přes celou šířku řezu.
    expect(Math.min(...pts.map((p) => p.x))).toBeCloseTo(0, 3);
    expect(Math.max(...pts.map((p) => p.x))).toBeCloseTo(frame.length, 3);
  });

  it('zkouška vydání 2: okno ani dveře ve zdi dům neotevřou – zemina uvnitř není, ani když řez kreslil dům před nimi', () => {
    const { f, draw } = scene();
    const { s } = draw('section', vec(-10_000, 4000), vec(20_000, 4000));
    const inside = () => soil(drawSection(f.model, s.id).primitives).flatMap((h) => h.polygon.filter((p) => p.x > 10_001 && p.x < 19_999)); // prettier-ignore
    expect(inside()).toEqual([]);
    const [wall, next] = Object.keys(f.model.elements) as [string, string];
    f.run('opening.create', { wallId: wall, offset: 2000 });
    f.run('opening.create', { wallId: next, offset: 2000, width: 1000, height: 2100, sill: 0 });
    expect(inside()).toEqual([]);
    const cold = JSON.parse(JSON.stringify(f.model)) as typeof f.model;
    const places = houseShape(f.model).places;
    expect(places).toHaveLength(1);
    expect(houseShape(cold).places).toEqual(places);
  });

  it('navrh-teren T1b 4: uvnitř domu není zemina ani v suterénu a pod podlahou, čára v něm je čárkovaná', () => {
    const { draw } = scene({ cellar: true });
    const { all } = draw('section', vec(-10_000, 4000), vec(20_000, 4000));
    const inHouse = (x: number) => x > 10_000 + 1 && x < 20_000 - 1;
    const hatches = soil(all);
    expect(hatches.length).toBeGreaterThan(1);
    for (const h of hatches) {
      expect(h.hatch.id).toBe('hatch.teren');
      expect(h.polygon.some((p) => inHouse(p.x))).toBe(false);
    }
    expect(along(lines(all, TERRAIN_ROLE.line)).some((p) => inHouse(p.x))).toBe(false);
    const through = lines(all, TERRAIN_ROLE.through);
    expect(through.length).toBeGreaterThan(0);
    expect(through.every((l) => l.stroke.lineType === 'dashed')).toBe(true);
  });

  it('navrh-teren T1b 4: garáž pod zahradou – uvnitř zemina není a co je v ní vidět, nezmizí; čára nad ní je plná', () => {
    const { f, draw, at } = scene({ terrain: false });
    // Suterén přesahuje přízemí na východ, strop má metr pod terénem.
    const buildingId = Object.keys(f.model.buildings)[0];
    const [cellar] = f.run('storey.create', { buildingId, name: '1.PP', elevation: -3800, height: 2600 });
    const typeId = f.type('Zdivo 300');
    const height = { baseStoreyId: cellar, baseOffset: 0, top: { kind: 'height', value: 2600 } };
    f.run('wall.rectangle', { storeyId: cellar, typeId, a: vec(0, 0), b: vec(17_000, 8000), height });
    f.run('terrain.create', { grid: HILL, georef: GEOREF });
    const { all, frame } = draw('section', vec(-14_000, 4000), vec(26_000, 4000));
    const [u, top] = [14_000 - frame.origin.x, at(vec(14_000, 4000))];
    expect(top).toBeGreaterThan(-1200 + 500);
    const inGarage = (p: Vec2) =>
      p.x > 11_000 - frame.origin.x && p.x < 16_500 - frame.origin.x && p.y < -1250;
    expect(soil(all).some((h) => pointInPolygon(vec(u, top - 100), h.polygon))).toBe(true);
    expect(soil(all).some((h) => h.polygon.some(inGarage))).toBe(false);
    // Vodorovná hrana zadní stěny u podlahy garáže zůstala.
    const seen = along(all.filter((p): p is Of<'line'> => p.kind === 'line' && p.source.role === 'pohledová hrana')); // prettier-ignore
    expect(seen.some(inGarage)).toBe(true);
    const over = along(lines(all, TERRAIN_ROLE.line)).filter((p) => Math.abs(p.x - u) < 1000);
    expect(over.length).toBeGreaterThan(5);
  });

  it('bouraný dům: kde je nakreslený, zemina v něm není; v novém stavu jde terén přes jeho místo', () => {
    const { f, draw } = scene();
    f.run('wall.setProperties', { wallIds: Object.keys(f.model.elements), status: 'demolished' });
    const { s, all } = draw('section', vec(-10_000, 4000), vec(20_000, 4000));
    const inHouse = (x: number) => x > 10_001 && x < 19_999;
    expect(along(lines(all, TERRAIN_ROLE.line)).some((p) => inHouse(p.x))).toBe(false);
    const fresh = Object.values(f.model.display.overrideCombinations).find(
      (c) => c.name === 'Fáze – nový stav',
    );
    f.run('section.update', { sectionId: s.id, phaseFilterId: fresh?.id });
    const next = drawSection(f.model, s.id).primitives;
    expect(along(lines(next, TERRAIN_ROLE.line)).some((p) => inHouse(p.x))).toBe(true);
    expect(lines(next, TERRAIN_ROLE.through)).toEqual([]);
  });

  it('zemina je pruh 5 mm na papíře těsně pod čarou; výšku pruhu, pera i vypnutí řídí styl', () => {
    const { f, draw, at } = scene();
    const { all, s, frame } = draw('section', vec(-14_000, 4000), vec(23_000, 4000));
    const top = at(atFrame(frame, 5000, 0));
    const covered = (list: readonly Of<'hatch'>[], z: number) =>
      list.some((h) => pointInPolygon(vec(5000, z), h.polygon));
    expect(covered(soil(all), top - 20)).toBe(true);
    expect(covered(soil(all), top - 230)).toBe(true);
    expect(covered(soil(all), top - 270)).toBe(false);
    expect(covered(soil(all), top + 20)).toBe(false);
    const items = {
      'terrain.soil': { options: { depth: 10 } },
      'terrain.line': { pen: 6, color: '#112233' },
    };
    f.run('display.setItems', { viewId: s.id, items });
    const next = drawSection(f.model, s.id).primitives;
    expect(covered(soil(next), top - 480)).toBe(true);
    expect(lines(next, TERRAIN_ROLE.line)[0]?.stroke).toEqual({
      pen: 6,
      color: '#112233',
      lineType: 'solid',
    });
    f.run('display.setItems', { viewId: s.id, items: { 'terrain.soil': { visible: false } } });
    expect(soil(drawSection(f.model, s.id).primitives)).toEqual([]);
    // Vypnutá vrstva Šrafy řezu platí i pro zeminu.
    f.run('display.setItems', { viewId: s.id, items: { 'terrain.soil': { visible: true } } });
    expect(soil(drawSection(f.model, s.id).primitives).length).toBeGreaterThan(0);
    const layerId = Object.values(f.model.display.layers).find((l) => l.name === 'Šrafy řezu')!.id;
    f.run('section.setLayerState', { sectionId: s.id, layerId, visible: false });
    expect(soil(drawSection(f.model, s.id).primitives)).toEqual([]);
  });

  it('zemina nezasahuje do pasu ani do štěrku pod deskou a základy zůstanou stejné', () => {
    const bare = scene({ founded: true, terrain: false });
    const with_ = scene({ founded: true });
    const [p, q] = [vec(-10_000, 4000), vec(20_000, 4000)];
    const cut = (all: readonly Primitive[]) =>
      all.filter((x) => (x.kind === 'hatch' && x.source.role === 'šrafa') || (x.kind === 'line' && x.source.role.includes('řez'))); // prettier-ignore
    const [a, b] = [bare.draw('section', p, q).all, with_.draw('section', p, q).all];
    expect(cut(b)).toEqual(cut(a));
    const solids = cut(b).filter((x): x is Of<'hatch'> => x.kind === 'hatch');
    expect(solids.length).toBeGreaterThan(5);
    for (const h of soil(b))
      for (const s of solids) {
        const c = h.polygon.map((v, i) => {
          const w = h.polygon[(i + 1) % h.polygon.length] as Vec2;
          return vec((v.x + w.x) / 2, (v.y + w.y) / 2 - 1);
        });
        const inside = c.filter((v) => pointInPolygon(v, s.polygon) && !near(s.polygon, v));
        expect(inside).toEqual([]);
      }
  });

  it('zemina v rovině řezu zakryje, co je za ní; projekt bez terénu se nemění', () => {
    const { draw, at } = scene();
    // Řez vedle domu: dům je vidět za rovinou, jeho pata je pod terénem.
    const { all, frame } = draw('section', vec(-14_000, -3000), vec(23_000, -3000));
    const seen = along(all.filter((p): p is Of<'line'> => p.kind === 'line' && p.source.role === 'pohledová hrana')); // prettier-ignore
    expect(seen.length).toBeGreaterThan(50);
    for (const p of seen) expect(p.y).toBeGreaterThan(at(atFrame(frame, p.x, 0)) - 1);
    const none = scene({ terrain: false }).draw('section', vec(-14_000, -3000), vec(23_000, -3000));
    expect(none.all.some((p) => Object.values(TERRAIN_ROLE).includes(p.source.role as never))).toBe(false);
  });
});

/** Je bod na obrysu (do 2 mm)? */
function near(ring: readonly Vec2[], p: Vec2): boolean {
  return ring.some((a, i) => {
    const b = ring[(i + 1) % ring.length] as Vec2;
    const n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / n;
    return t > -2 && t < n + 2 && Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / n < 2;
  });
}

describe('navrh-teren T1b 5: terén v pohledu na fasádu', () => {
  it('navrh-teren T1b 5: čára se u rohů domu dotýká fasády ve výšce terénu pod rohem', () => {
    const { draw, at } = scene();
    const { all, frame } = draw('elevation', vec(-9000, -12_000), vec(20_000, -12_000));
    const pts = along(lines(all, TERRAIN_ROLE.line));
    for (const corner of [vec(-300, -300), vec(10_300, -300)]) {
      const u = corner.x - frame.origin.x;
      const z = pts.reduce((a, p) => (Math.abs(p.x - u) < Math.abs(a.x - u) ? p : a));
      expect(Math.abs(z.y - at(corner))).toBeLessThan(15);
    }
  });

  it('pod čarou se z domu kreslí jen čárkovaný obrys, u ustoupené části jde čára po boční stěně', () => {
    const { f, draw, at } = scene();
    f.run('wall.rectangle', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), a: vec(10_600, 4000), b: vec(16_000, 8000) }); // prettier-ignore
    const { all, frame } = draw('elevation', vec(-9000, -12_000), vec(26_000, -12_000));
    const line = along(lines(all, TERRAIN_ROLE.line));
    const seen = along(all.filter((p): p is Of<'line'> => p.kind === 'line' && p.source.role === 'pohledová hrana')); // prettier-ignore
    const z = (x: number) => Math.min(...line.filter((p) => Math.abs(p.x - x) < 120).map((p) => p.y));
    for (const p of seen) expect(p.y).toBeGreaterThan(z(p.x) - 1);
    const below = lines(all, TERRAIN_ROLE.below);
    expect(below.length).toBeGreaterThan(1);
    expect(below.every((l) => l.stroke.lineType === 'dashed')).toBe(true);
    // Uprostřed ustoupené části platí výška u její stěny, ne u přední fasády.
    const u = 13_300 - frame.origin.x;
    const here = line.reduce((a, p) => (Math.abs(p.x - u) < Math.abs(a.x - u) ? p : a));
    expect(Math.abs(here.y - at(vec(here.x + frame.origin.x, 3700)))).toBeLessThan(1);
  });

  it('základ vyčnívající ve svahu ze země je v pohledu vidět, zbytek pod terénem čárkovaně', () => {
    const { f, draw } = scene({ founded: true });
    const { all } = draw('elevation', vec(-9000, -12_000), vec(20_000, -12_000));
    const base = all.filter((p) => p.kind === 'line' && p.source.role === 'pohledová hrana' && f.model.footings[p.source.elementId ?? '']); // prettier-ignore
    expect(base.length).toBeGreaterThan(0);
    expect(
      lines(all, TERRAIN_ROLE.below)
        .flatMap((l) => l.points)
        .some((p) => p.y < -1200),
    ).toBe(true);
  });
});

it('revize 2026-12-30: průběh terénu v řezu má výšku i na úplném konci čáry', () => {
  const { f } = scene();
  const lost = Array.from({ length: 40 }, (_, i) => {
    const points = [vec(-9000 - i * 17.3, -7000), vec(9000 + i * 11.9, 6000 + i * 7.7)];
    const [id] = f.run('section.create', { points });
    const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[id as string]!);
    return groundZ(f.model, id as string, frame.length) === null;
  });
  expect(lost).not.toContain(true);
});
