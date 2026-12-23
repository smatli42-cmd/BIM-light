// Krokve u střešních oken v sousedních polích a krokve v přesahu štítu (dům s podkrovím, fronta-nalezu-2).
import { describe, expect, it } from 'vitest';
import { beamSolid } from '../beam/geometry.ts';
import { allBeams } from '../beam/queries.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

const EPS = 1;

/** Sedlová střecha 10 × 8 m, 40°, krokve po 980 (šířka krokve 100); hřeben po x. */
function house(frame: Record<string, unknown> = {}) {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 40, refOffset: 1000 },
    ...{ rect: { a: vec(0, 0), b: vec(10000, 8000) }, overhang: 450 },
  });
  f.run('roofFrame.create', { roofId, spacing: 980, ...frame });
  const place = (x: number, sill: number, fitRafters: boolean) =>
    f.run('roofWindow.place', {
      ...{ roofId, point: vec(x, 2000), sill, template: 'stresni-kyvne-78x118', fitRafters },
    });
  /** Rozsah tělesa trámů po hřebeni (x), jen jižní rovina. */
  const spans = (role: string) =>
    allBeams(f.model)
      .filter((b) => b.role === role && (b.start.y + b.end.y) / 2 < 4000)
      .map((b) => {
        const xs = beamSolid(f.model, b).faces.flat().map((p) => p.x); // prettier-ignore
        const ys = [b.start.y, b.end.y];
        return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
      })
      .sort((a, b) => a.x0 - b.x0);
  return { f, roofId, place, spans };
}

/** Dvojice krokví, které se v půdorysu překrývají. */
const clashes = (list: ReturnType<ReturnType<typeof house>['spans']>) =>
  list.flatMap((a, i) =>
    list.slice(i + 1).filter((b) => b.x0 < a.x1 - EPS && b.y0 < a.y1 - EPS && b.y1 > a.y0 + EPS),
  );

describe('fronta-nalezu-2 / DP-8: střešní okna v sousedních polích', () => {
  it('mezi dvěma okny je jedna společná krokev, výměny obou oken k ní dojdou', () => {
    const { place, spans } = house();
    place(4500, 1800, true);
    place(5500, 1800, true);
    const rafters = spans('rafter');
    expect(clashes(rafters)).toEqual([]);
    const trimmers = spans('trimmer');
    expect(trimmers).toHaveLength(4);
    for (const t of trimmers) {
      expect(rafters.some((r) => Math.abs(r.x1 - t.x0) < EPS)).toBe(true);
      expect(rafters.some((r) => Math.abs(r.x0 - t.x1) < EPS)).toBe(true);
    }
  });

  it('mezera užší než krokev: i tak jen jedna krokev uprostřed, ne dvě přes sebe', () => {
    const { place, spans } = house();
    place(4500, 1800, false);
    place(4500 + 780 + 60, 1800, false);
    const between = spans('rafter').filter((r) => r.x1 > 4850 && r.x0 < 5000);
    // Otvory krokev přeruší (pod okny a nad nimi), obě části ale leží v jedné přímce.
    expect(new Set(between.map((r) => Math.round(r.x0))).size).toBe(1);
    expect(clashes(spans('rafter'))).toEqual([]);
  });

  it('okna nad sebou ve stejném poli nemají krajní krokve dvakrát', () => {
    const { place, spans } = house();
    place(5000, 1600, true);
    place(5000, 3000, true);
    expect(clashes(spans('rafter'))).toEqual([]);
    expect(spans('trimmer')).toHaveLength(4);
  });

  it('okna dál od sebe: každé má své dvě krajní krokve jako dřív', () => {
    const { place, spans } = house();
    place(3000, 1800, false);
    place(7000, 1800, false);
    const near = (x: number) => spans('rafter').filter((r) => Math.abs((r.x0 + r.x1) / 2 - x) < 600);
    expect(near(3000).length).toBeGreaterThanOrEqual(3);
    expect(clashes(spans('rafter'))).toEqual([]);
  });
});

describe('fronta-nalezu-2 / DP-9: volba Krokev v přesahu štítu', () => {
  it('vypnutá volba krajní krokve v přesahu nevytvoří, zapnutá ano', () => {
    const over = (h: ReturnType<typeof house>) =>
      h.spans('rafter').filter((r) => r.x1 < 0 || r.x0 > 10000).length;
    expect(over(house())).toBe(2);
    const h = house({ gableRafters: false });
    expect(over(h)).toBe(0);
    h.f.run('roofFrame.update', { roofId: h.roofId, gableRafters: true });
    expect(over(h)).toBe(2);
  });
});

describe('rozhodnutí 11 / krovy: více otvorů za sebou (revize RS-7, RS-8)', () => {
  it('krokev přes dvě okna nad sebou: kus mezi výměnami, nad horním oknem další, žádný skrz okno', () => {
    const { f, roofId } = house();
    for (const [y, sill] of [
      [1200, 1200],
      [2900, 2600],
    ] as const)
      // prettier-ignore
      f.run('roofWindow.place', {
        ...{ roofId, point: vec(4550, y), sill, template: 'stresni-kyvne-78x118', fitRafters: false },
      });
    const windows = Object.values(f.model.slabOpenings).map((o) => o.roofPlace!);
    expect(windows).toHaveLength(2);
    const parts = allBeams(f.model).filter((b) => /^r0:\d+\./.test(b.generator?.key ?? ''));
    expect(parts.map((b) => b.generator?.key?.split('.')[1]).sort()).toContain('m1');
    const trims = allBeams(f.model)
      .filter((b) => b.role === 'trimmer')
      .map((b) => b.start.y)
      .sort((a, b) => a - b);
    // Mezi dolní a horní výměnou téhož okna krokev není.
    const gaps =
      trims.length === 4 ? [trims.slice(0, 2), trims.slice(2)] : [[-9999, trims[0]!], trims.slice(1)];
    for (const [a, b] of gaps as [number, number][])
      for (const r of parts) expect(r.end.y <= a + 1 || r.start.y >= b - 1).toBe(true);
  });

  it('pozednice pod dvěma vikýři v líci fasády: tři kusy, žádný neprochází vikýřem', () => {
    const f = fixture();
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 800 },
      ...{ rect: { a: vec(0, 0), b: vec(14000, 8000) } },
    });
    f.run('roofFrame.create', { roofId });
    for (const along of [10500, 3500])
      f.run('dormer.create', {
        ...{ roofId, edge: 0, along, front: 'facade', eaveDistance: 0, width: 2400, frontHeight: 2400 },
      });
    const plates = allBeams(f.model)
      .filter((b) => b.generator?.key?.startsWith('w0'))
      .map((b) => [b.start.x, b.end.x] as const)
      .sort((a, b) => a[0] - b[0]);
    expect(plates).toEqual([[0, 2300], [4700, 9300], [11700, 14000]]); // prettier-ignore
  });
});

describe('revize 2026-12-24 (RS-28): ručně upravená výměna a smazání jiného okna', () => {
  it('zamčená výměna zůstane u svého okna a nevznikne na ní druhá', () => {
    const { f, place, spans } = house();
    place(2500, 1500, false);
    place(7500, 1500, false);
    const mine = allBeams(f.model).find((b) => b.role === 'trimmer' && b.start.x > 5000);
    if (!mine) throw new Error('chybí výměna');
    f.run('beam.update', { beamIds: [mine.id], end: { ...mine.end, z: mine.end.z + 5 } });
    const first = Object.values(f.model.slabOpenings).find((o) => o.outline.every((p) => p.x < 5000));
    f.run('selection.delete', { slabOpeningIds: [first?.id] });
    expect(spans('trimmer')).toHaveLength(2);
    expect(allBeams(f.model).find((b) => b.id === mine.id)?.generator?.locked).toBe(true);
  });
});
