// Nálezy revize 2026-12-24 u střech a krovů (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { type Beam } from '../beam/types.ts';
import { roofWindowHoles } from '../roof-window/cut.ts';
import { vec } from '../geometry/index.ts';
import { roofPlaneAreas } from '../roof-edge/report.ts';
import { fixture } from '../testing/fixture.ts';
import { roofSolidsCut } from './solids.ts';
import { type Roof } from './types.ts';

describe('RV-59', () => {
  it('revize 12-24 RV-59: stupňovitý dům: zadní rovina nižšího křídla má i nosnou vrstvu a plochu nad stavbou', () => {
    const f = fixture();
    const s = { kind: 'slope', slope: 35, overhang: 0 };
    const g = { kind: 'gable', slope: 35, overhang: 0 };
    const [id] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      outline: [vec(0, 0), vec(10000, 0), vec(10000, 6000), vec(5000, 6000), vec(5000, 8000), vec(0, 8000)],
      edges: [s, g, s, g, s, g],
    });
    const roof = f.model.elements[id!] as Roof;
    // Rovina 2 = nižší křídlo x 5000–10000, y 3000–6000: 15 m² v půdorysu, 18,3 m² ve sklonu.
    const back = roofPlaneAreas(f.model, roof).find((p) => p.plane === 2)!;
    const plan = (ps: readonly { x: number; y: number }[]) =>
      Math.abs(
        ps.reduce((a, p, i) => a + p.x * ps[(i + 1) % ps.length]!.y - ps[(i + 1) % ps.length]!.x * p.y, 0),
      ) / 2e6;
    const own = roofSolidsCut(f.model, roof).filter((x) => x.plane === 2 && !x.rafter);
    const layers = [0, 1, 2, 3].map((l) =>
      own.filter((x) => x.layer === l).reduce((a, x) => a + plan(x.top), 0),
    );
    expect.soft(layers.map(Math.round)).toEqual([15, 15, 15, 15]); // vyjde 0, 0, 0, 15
    expect.soft(back.overhang).toBeCloseTo(0, 2);
    expect(back.main).toBeCloseTo(15 / Math.cos((35 * Math.PI) / 180), 1);
  });
});

describe('RV-65', () => {
  function scene() {
    const f = fixture();
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: vec(0, 0), b: vec(12000, 8000) },
      shape: 'gable',
      slope: 45,
      overhang: 500,
      refOffset: 1000,
    });
    f.run('roofFrame.create', { roofId, collars: false });
    const beams = (role: string) =>
      Object.values(f.model.elements).filter((e): e is Beam => e.category === 'beam' && e.role === role);
    return { f, roofId: roofId!, beams };
  }
  it('revize 12-24 RV-65: dva vikýře na jedné fasádě: pozednice se přeruší u obou', () => {
    const { f, roofId, beams } = scene();
    for (const along of [3000, 9000])
      f.run('dormer.create', {
        roofId,
        edge: 0,
        along,
        front: 'facade',
        eaveDistance: 0,
        width: 2000,
        window: false,
      });
    // Otvory vikýřů x 2000–4000 a 8000–10000; vyjde pozednice 4000–12000 skrz druhý.
    const through = beams('wallplate').filter(
      (b) => b.start.y < 1 && Math.min(b.start.x, b.end.x) < 8999 && Math.max(b.start.x, b.end.x) > 9001,
    );
    expect(through.map((b) => [b.start.x, b.end.x])).toEqual([]);
  });
});

describe('RV-66', () => {
  function scene() {
    const f = fixture();
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: vec(0, 0), b: vec(12000, 8000) },
      shape: 'gable',
      slope: 45,
      overhang: 500,
      refOffset: 1000,
    });
    f.run('roofFrame.create', { roofId, collars: false });
    const beams = (role: string) =>
      Object.values(f.model.elements).filter((e): e is Beam => e.category === 'beam' && e.role === role);
    return { f, roofId: roofId!, beams };
  }
  it('revize 12-24 RV-66: dvě střešní okna nad sebou: krokev se přeruší u obou', () => {
    const { f, roofId, beams } = scene();
    const p = { roofId, edge: 0, s: 5000, template: 'stresni-kyvne-78x118' };
    f.run('roofWindow.place', { ...p, sill: 1500 });
    f.run('roofWindow.place', { ...p, sill: 3000 });
    // Druhé okno x 4585–5415, y 1562–2432; vyjde krokev x 5150 od y 1441 až ke hřebeni.
    const through = beams('rafter').filter(
      (b) => b.start.x > 4650 && b.start.x < 5350 && b.start.y < 1900 && b.end.y > 2100 && b.end.y <= 4001,
    );
    expect(through.map((b) => [b.generator?.key, b.start.y, b.end.y])).toEqual([]);
  });
});

it('revize 12-24 RV-66: menší okno těsně vedle většího: krokev mezi nimi nezačíná uvnitř většího', () => {
  const f = fixture();
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: vec(0, 0), b: vec(12000, 8000) },
    shape: 'gable',
    slope: 45,
    overhang: 500,
    refOffset: 1000,
  });
  f.run('roofFrame.create', { roofId, collars: false });
  const place = (template: string, s: number, sill: number) =>
    f.run('roofWindow.place', { roofId, edge: 0, s, sill, template });
  place('stresni-vyklopne-94x140', 5000, 2500);
  place('stresni-vylez-55x78', 5830, 2700);
  const box = (h: readonly { x: number; y: number }[]) => {
    const [xs, ys] = [h.map((p) => p.x), h.map((p) => p.y)];
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  const [big, small] = roofWindowHoles(f.model, roofId!)
    .map(box)
    .sort((a, b) => a.x0 - b.x0) as [ReturnType<typeof box>, ReturnType<typeof box>];
  // Mezera je užší než krokev a menší okno leží po spádu celé ve výšce většího.
  expect(small.x0 - big.x1).toBeGreaterThan(0);
  expect(small.x0 - big.x1).toBeLessThan(80);
  expect(small.y1).toBeLessThan(big.y1 - 200);
  const mid = (small.x0 + big.x1) / 2;
  const upper = Object.values(f.model.elements)
    .filter((e): e is Beam => e.category === 'beam' && e.role === 'rafter')
    .filter((b) => Math.abs(b.start.x - mid) < 60 && b.start.y > big.y0 && b.start.y < 4000);
  expect(upper.map((b) => b.start.y > big.y1)).toEqual([true]);
});
