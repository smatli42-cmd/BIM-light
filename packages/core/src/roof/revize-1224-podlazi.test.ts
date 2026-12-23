// Nálezy revize 2026-12-24 u střech a jejich podlaží (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { type Beam } from '../beam/types.ts';
import { roofPlaneAreas } from '../roof-edge/report.ts';
import { fixture } from '../testing/fixture.ts';
import { type Wall } from '../wall/types.ts';
import { type RoofSolid, roofSolidsCut, solidTriangles } from './solids.ts';
import { type Roof } from './types.ts';

type F = ReturnType<typeof fixture>;
const beams = (f: F, role?: string) =>
  Object.values(f.model.elements).filter(
    (e): e is Beam => e.category === 'beam' && (!role || e.role === role),
  );
const absZ = (f: F, b: Beam) => b.start.z + (f.model.storeys[b.storeyId]?.elevation ?? 0);
const gable = (f: F, extra: Record<string, unknown> = {}) =>
  f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    overhang: 500,
    refOffset: 4000,
    ...extra,
  })[0] as string;

describe('RV-85', () => {
  // Stupňovitý dům s vyšším křídlem na opačné straně než v RV-59: společná přední rovina přes obě křídla.

  it('revize 12-24 RV-85: (RV-59 zrcadlově): vyšší křídlo na konci přední hrany – přední rovina má všechny vrstvy na celých 35 m²', () => {
    const f = fixture();
    const s = { kind: 'slope', slope: 35, overhang: 0 };
    const g = { kind: 'gable', slope: 35, overhang: 0 };
    const outline = [
      [0, 0],
      [10000, 0],
      [10000, 8000],
      [5000, 8000],
      [5000, 6000],
      [0, 6000],
    ].map(([x, y]) => ({ x: x!, y: y! }));
    const [id] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      outline,
      edges: [s, g, s, g, s, g],
    });
    const roof = f.model.elements[id!] as Roof;
    const plan = (ps: readonly { x: number; y: number }[]) =>
      Math.abs(
        ps.reduce((a, p, i) => a + p.x * ps[(i + 1) % ps.length]!.y - ps[(i + 1) % ps.length]!.x * p.y, 0),
      ) / 2e6;
    const front = roofSolidsCut(f.model, roof).filter((x) => x.plane === 0 && !x.rafter);
    const layers = [0, 1, 2, 3].map((l) =>
      Math.round(front.filter((x) => x.layer === l).reduce((a, x) => a + plan(x.top), 0)),
    );
    expect.soft(layers).toEqual([35, 35, 35, 35]);
    const area = roofPlaneAreas(f.model, roof).find((p) => p.plane === 0)!;
    expect(area.main).toBeCloseTo(35 / Math.cos((35 * Math.PI) / 180), 1);
  });
});

describe('RV-86', () => {
  // roof.setStorey keepElevation: středové vaznice plných vazeb se musí držet stejné skutečné výšky.

  it('revize 12-24 RV-86: keepElevation: středové vaznice a dolní kleštiny zůstanou ve skutečné výšce', () => {
    const f = fixture();
    const [s2] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const roofId = gable(f);
    f.run('roofFrame.create', { roofId, preset: 'standing2' });
    const z = () =>
      ['purlin', 'collar'].map((r) => [...new Set(beams(f, r).map((b) => Math.round(absZ(f, b))))].sort());
    const before = z();
    f.run('roof.setStorey', { roofIds: [roofId], storeyId: s2, keepElevation: true });
    expect(z()).toEqual(before);
  });
});

describe('RV-87', () => {
  // roof.setStorey keepElevation: vikýř s čelem v líci fasády (frontBase nad podlažím střechy).

  it('revize 12-24 RV-87: keepElevation: čelo vikýře v líci fasády zůstane ve skutečné výšce', () => {
    const f = fixture();
    const [s2] = f.run('storey.create', { name: '2.NP', elevation: 1200, height: 3000 });
    const roofId = gable(f);
    f.run('dormer.create', {
      roofId,
      edge: 0,
      along: 6000,
      front: 'facade',
      eaveDistance: 0,
      frontBase: 3000,
      frontHeight: 2400,
      width: 2000,
      window: false,
    });
    const top = () =>
      Object.values(f.model.elements)
        .filter((e) => e.generator?.key === 'roof')
        .map((e) => (e.category === 'roof' ? e.refOffset + (f.model.storeys[e.storeyId]?.elevation ?? 0) : 0))
        .map(Math.round);
    const base = () =>
      Object.values(f.model.elements)
        .filter((e): e is Wall => e.category === 'wall' && e.generator?.key === 'front')
        .map((w) =>
          Math.round((f.model.storeys[w.height.baseStoreyId]?.elevation ?? 0) + w.height.baseOffset),
        );
    const before = [top(), base()];
    expect(before.flat()).toHaveLength(2);
    f.run('roof.setStorey', { roofIds: [roofId], storeyId: s2, keepElevation: true });
    expect([top(), base()]).toEqual(before);
  });
});

describe('RV-94', () => {
  // Střešní okno v protější rovině za vikýřem na hřeben.
  /** Objem těles (m³) z trojúhelníků povrchu. */
  const volumeOf = (ss: readonly RoofSolid[]) =>
    Math.round(
      Math.abs(
        ss.reduce(
          (a, s) =>
            a +
            Math.abs(
              solidTriangles(s).reduce(
                (v, [p, q, r]) =>
                  v +
                  (p.x * (q.y * r.z - q.z * r.y) -
                    p.y * (q.x * r.z - q.z * r.x) +
                    p.z * (q.x * r.y - q.y * r.x)) /
                    6,
                0,
              ),
            ),
          0,
        ),
      ) / 1e6,
    ) / 1000;

  /** O kolik m³ zmenší střešní okno (x ≈ 6000) protější rovinu střechy. */
  function windowVolume(dormer: boolean) {
    const f = fixture();
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 8000 } },
      shape: 'gable',
      slope: 45,
      overhang: 500,
      refOffset: 1000,
    });
    const vol = () =>
      volumeOf(roofSolidsCut(f.model, f.model.elements[roofId!] as Roof).filter((s) => s.plane === 2));
    if (dormer)
      f.run('dormer.create', {
        roofId,
        edge: 0,
        along: 6000,
        front: 'roof',
        eaveDistance: 800,
        width: 3000,
        roofTo: 'ridge',
        window: false,
      });
    const v0 = vol();
    f.run('roofWindow.place', {
      roofId,
      point: { x: 6000, y: 5800 },
      atPoint: true,
      template: 'stresni-kyvne-78x118',
    });
    const o = Object.values(f.model.slabOpenings).find((x) => x.roofPlace)!;
    return {
      x: Math.round((o.outline[0]!.x + o.outline[2]!.x) / 2),
      edge: o.roofPlace!.edge,
      dV: v0 - vol(),
    };
  }
  it('revize 12-24 RV-94: okno v protější rovině za vikýřem na hřeben ubere stejný objem jako bez vikýře', () => {
    const [a, b] = [windowVolume(false), windowVolume(true)];
    expect(a.edge).toBe(2);
    expect({ ...b, dV: b.dV.toFixed(3) }).toEqual({ ...a, dV: a.dV.toFixed(3) });
  });
});
