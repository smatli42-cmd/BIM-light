// Vrstevnice v půdorysu (navrh-teren T1b, body 1 a 2) a průběh terénu.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../../drawing/primitives.ts';
import { vec, type Vec2 } from '../../geometry/index.ts';
import { sourceBox } from '../../sheet/source.ts';
import { fixture } from '../../testing/fixture.ts';
import { drawView } from '../../view/draw-view.ts';
import { heightAtLocal } from '../height.ts';
import type { Terrain } from '../types.ts';
import { TERRAIN_ROLE } from './look.ts';
import { profileAt, terrainProfile } from './profile.ts';

export const GEOREF = { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 };
/** Rovina 80 × 80 m kolem počátku, spád 10 % k západu, u počátku 249,9 m n. m. */
const plane = (percent = 10, wave = 0) => ({
  x0: -741_640,
  y0: -1_044_040,
  step: 2,
  cols: 41,
  rows: 41,
  elevations: Array.from({ length: 41 * 41 }, (_, i) => {
    const [x, y] = [(i % 41) * 2 - 40, Math.floor(i / 41) * 2 - 40];
    return Math.round((249.9 + (percent / 100) * x + wave * Math.sin(x / 7) * Math.cos(y / 5)) * 100) / 100;
  }),
  fetched: '2026-12-24',
});

function scene(o: { house?: boolean; rotationDeg?: number; wave?: number } = {}) {
  const f = fixture();
  f.run('terrain.create', {
    grid: plane(10, o.wave),
    georef: { ...GEOREF, rotationDeg: o.rotationDeg ?? 0 },
  });
  if (o.house)
    f.run('wall.rectangle', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), a: vec(-5000, -4000), b: vec(5000, 4000) }); // prettier-ignore
  const view = () => Object.values(f.model.views).find((v) => v.storeyId === f.storeyId && !v.kind)!;
  const prims = () => drawView(f.model, view().id).primitives;
  return { f, view, prims, terrain: () => f.model.site?.terrain as Terrain };
}
type Line = Extract<Primitive, { kind: 'line' }>;
type Text = Extract<Primitive, { kind: 'text' }>;
const lines = (all: readonly Primitive[], ...roles: string[]) =>
  all.filter((p): p is Line => p.kind === 'line' && roles.includes(p.source.role));
const texts = (all: readonly Primitive[]) =>
  all.filter((p): p is Text => p.kind === 'text' && p.source.role === TERRAIN_ROLE.contourText);
const { contour, contourMajor } = TERRAIN_ROLE;

describe('navrh-teren T1b 1–2: vrstevnice v půdorysu', () => {
  it('navrh-teren T1b 1: rovina se sklonem 10 % má vrstevnice po 0,5 m přesně 5 m od sebe', () => {
    const { prims } = scene();
    const xs = [...new Set(lines(prims(), contour, contourMajor).map((l) => Math.round((l.points[0] as Vec2).x * 100) / 100))].sort((a, b) => a - b); // prettier-ignore
    expect(xs.length).toBeGreaterThan(12);
    xs.slice(1).forEach((x, i) => expect(x - (xs[i] as number)).toBeCloseTo(5000, 1));
  });

  it('navrh-teren T1b 2: každá pátá je silná a popsaná v přerušení čáry, popis čte zdola nebo zprava', () => {
    const { prims } = scene({ rotationDeg: 200 });
    const all = prims();
    const [thin, thick] = [lines(all, contour), lines(all, contourMajor)];
    expect(new Set(thin.map((l) => l.stroke.pen))).toEqual(new Set([1]));
    expect(new Set(thick.map((l) => l.stroke.pen))).toEqual(new Set([4]));
    const labels = texts(all);
    expect([...new Set(labels.map((t) => t.text))].sort()).toEqual(['247,5', '250,0', '252,5']);
    for (const t of labels) {
      expect(t.angle).toBeGreaterThan(-Math.PI / 2);
      expect(t.angle).toBeLessThanOrEqual(Math.PI / 2 + 1e-9);
      // V místě popisu čára není: nejbližší konec je za polovinou textu.
      const near = Math.min(...thick.flatMap((l) => l.points.map((p) => Math.hypot(p.x - t.at.x, p.y - t.at.y)))); // prettier-ignore
      expect(near).toBeGreaterThan(t.heightMm * 50);
    }
  });

  it('uvnitř domu vrstevnice nejsou a kolem sahají 25 m; okolí, rozteč i popisy mění styl', () => {
    const { f, prims, view } = scene({ house: true });
    const pts = () => lines(prims(), contour, contourMajor).flatMap((l) => l.points);
    for (const p of pts()) expect(Math.abs(p.x) < 4990 && Math.abs(p.y) < 3990).toBe(false);
    expect(Math.max(...pts().map((p) => p.y))).toBeCloseTo(4150 + 25000, -3);
    const items = { 'terrain.contour': { options: { step: '1', around: 10 } }, 'terrain.contourMajor': { options: { labels: false } } }; // prettier-ignore
    f.run('display.setItems', { styleId: view().styleId, items });
    expect(Math.max(...pts().map((p) => p.y))).toBeCloseTo(4150 + 10000, -3);
    expect(texts(prims())).toEqual([]);
    const xs = new Set(lines(prims(), contour, contourMajor).map((l) => Math.round((l.points[0] as Vec2).x / 100))); // prettier-ignore
    expect([...xs].every((x) => Math.abs((x - 10) % 100) === 0)).toBe(true);
  });

  it('jen podlaží u země; skrytý terén a vypnutá vrstva nekreslí nic', () => {
    const { f, view, terrain } = scene({ house: true });
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 2800 });
    const upper = Object.values(f.model.views).find((v) => v.storeyId !== f.storeyId && !v.kind)!;
    expect(lines(drawView(f.model, upper.id).primitives, contour, contourMajor)).toEqual([]);
    f.run('display.setItems', { viewId: upper.id, items: { 'terrain.contour': { options: { storeys: 'all' } } } }); // prettier-ignore
    expect(lines(drawView(f.model, upper.id).primitives, contour).length).toBeGreaterThan(5);
    const hidden = { ...f.model.views, [view().id]: { ...view(), hiddenElements: [terrain().id] } };
    expect(
      lines(drawView({ ...f.model, views: hidden }, view().id).primitives, contour, contourMajor),
    ).toEqual([]);
  });

  it('terén nenafoukne rámeček půdorysu na výkrese', () => {
    const { f, view } = scene({ house: true });
    const [id] = f.run('view.save', { viewId: view().id, name: 'Půdorys 1.NP' }) as [string];
    const box = sourceBox(f.model, { kind: 'view', id })!;
    expect(box.max.x - box.min.x).toBeLessThan(10_600 + 2 * 15 * view().scale + 1);
  });

  it('v okolí domu je řešený pozemek červeně, bez řešeného pozemku nic', () => {
    const { f, prims } = scene({ house: true });
    expect(lines(prims(), TERRAIN_ROLE.plot)).toEqual([]);
    const e = GEOREF.sjtskY;
    const n = GEOREF.sjtskX;
    const ring = [[-e - 9, -n - 9], [-e + 9, -n - 9], [-e + 9, -n + 9], [-e - 9, -n + 9]]; // prettier-ignore
    f.run('site.setParcels', { parcels: [{ number: '1/1', cadastre: 999_999, areaM2: 324, rings: [ring], role: 'subject' }] }); // prettier-ignore
    const [plot] = lines(prims(), TERRAIN_ROLE.plot);
    expect(plot?.stroke).toEqual({ pen: 4, color: '#d6423a', lineType: 'dash-dot' });
  });
});

describe('navrh-teren T1b 3: průběh terénu', () => {
  it('v každém bodě dává výšku jako dotaz na výšku terénu', () => {
    const { f, terrain } = scene({ rotationDeg: 34, wave: 1.7 });
    const g = f.model.project.georef;
    const [a, b] = [vec(-21_300, 7_700), vec(26_100, -12_900)];
    const lines = terrainProfile(terrain(), g, a, b);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    for (let i = 0; i <= 997; i++) {
      const k = i / 997;
      const z = heightAtLocal(terrain(), g, vec(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k));
      expect(Math.abs((profileAt(lines, k * length) as number) - (z as number))).toBeLessThan(0.5);
    }
  });

  it('pozdější podklad má přednost, na jeho kraji je svislý skok, mimo terén se čára přeruší', () => {
    const { f, terrain } = scene();
    f.run('terrain.addSource', { grid: { x0: -741_604, y0: -1_044_004, step: 1, cols: 9, rows: 9, elevations: Array(81).fill(251), fetched: '2026-12-24' } }); // prettier-ignore
    const [line, ...more] = terrainProfile(
      terrain(),
      f.model.project.georef,
      vec(-60_000, 0),
      vec(60_000, 0),
    );
    expect(more).toEqual([]);
    const at = (s: number) => profileAt([line!], s);
    expect(at(60_000)).toBeCloseTo(1000, 3);
    expect(at(60_000 - 4010)).toBeCloseTo(-100 - 401, 0);
    expect(line![0]!.s).toBeCloseTo(20_000, 3);
    expect(at(10_000)).toBeNull();
  });
});
