// Rozhodnutí 2026-12-24 (docs/revize/2026-12-24-k-rozhodnuti.md) body 10 a 11: dům s odskokem a stupňovitý
// dům – štítek mezi rovinami různého sklonu a okraj střechy rovnoběžně se štítem. Čísla spočítaná ručně.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { roofLineLengths, roofPlaneAreas } from '../roof-edge/report.ts';
import { signedArea } from '../slab/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import { faceLoop, loopArea } from './faces.ts';
import { roofGeometry } from './planes.ts';
import { straightSkeleton } from './skeleton.ts';
import { roofSolidsCut } from './solids.ts';
import type { Roof } from './types.ts';

const plan = (ps: readonly Vec2[]) =>
  Math.abs(
    ps.reduce((a, p, i) => a + p.x * ps[(i + 1) % ps.length]!.y - ps[(i + 1) % ps.length]!.x * p.y, 0),
  ) / 2e6;
const cos = (deg: number) => Math.cos((deg * Math.PI) / 180);
const round = (p: Vec2) => [Math.round(p.x), Math.round(p.y)];

function roof(outline: Vec2[], edges: Record<string, unknown>[]) {
  const f = fixture();
  const [id] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    outline,
    edges,
  });
  const r = f.model.elements[id!] as Roof;
  const geo = roofGeometry(f.model, r);
  const areas = roofPlaneAreas(f.model, r);
  return { f, r, geo, of: (i: number) => geo.planes.find((p) => p.edge === i)!, areas };
}

describe('k rozhodnutí 12-24 / bod 11 (RV-73): stupňovitý dům s přesahem 500', () => {
  const s = { kind: 'slope', slope: 35, overhang: 500 };
  const g = { kind: 'gable', slope: 35, overhang: 500 };
  const house = () =>
    roof(
      [vec(0, 0), vec(10000, 0), vec(10000, 6000), vec(5000, 6000), vec(5000, 8000), vec(0, 8000)],
      [s, g, s, g, s, g],
    );

  it('k rozhodnutí 12-24 / bod 11: okraj u mezištítu jde rovnoběžně se štítem, nižší křídlo končí o stěnu', () => {
    const { of } = house();
    // Vyšší křídlo přesahuje mezištít x = 5000 na 5500 po celé délce, nižší začíná na 5000.
    expect(of(0).polygon.map(round)).toEqual([
      [-500, -500],
      [10500, -500],
      [10500, 3000],
      [5500, 3000],
      [5500, 4000],
      [-500, 4000],
    ]);
    expect(of(4).polygon.map(round)).toEqual([
      [5500, 8500],
      [-500, 8500],
      [-500, 4000],
      [5500, 4000],
    ]);
    expect(of(2).polygon.map(round)).toEqual([
      [10500, 6500],
      [5000, 6500],
      [5000, 3000],
      [10500, 3000],
    ]);
  });

  /** Přesah u hřebene nižšího křídla skončí tam, kde by se krytina 30 mm prostupovala s jeho krytinou (V2-1), m. */
  const ended = 0.03 / (2 * Math.sin((35 * Math.PI) / 180));

  it('k rozhodnutí 12-24 / bod 11: plochy – přední 44,5, nižší 19,25, zadní 27 m² půdorysu; přesah zvlášť', () => {
    const { areas, r, f } = house();
    const at = (i: number) => areas.find((a) => a.plane === i)!;
    // Přední: 11 × 3,5 + 6 × 1; nižší zadní: 5,5 × 3,5; vyšší zadní: 6 × 4,5.
    expect(at(0).area).toBeCloseTo((44.5 - 0.5 * ended) / cos(35), 3);
    expect(at(2).area).toBeCloseTo(19.25 / cos(35), 2);
    expect(at(4).area).toBeCloseTo(27 / cos(35), 2);
    // Nad stavbou: přední 10 × 3 + 5 × 1, nižší 5 × 3, vyšší 5 × 4.
    expect(at(0).main).toBeCloseTo(35 / cos(35), 2);
    expect(at(2).main).toBeCloseTo(15 / cos(35), 2);
    expect(at(4).main).toBeCloseTo(20 / cos(35), 2);
    // Vnitřní vrstva končí u stěny i v pásu u mezištítu, krytina jde do přesahu.
    const sum = (plane: number, layer: number) =>
      roofSolidsCut(f.model, r)
        .filter((x) => x.plane === plane && x.layer === layer && !x.rafter)
        .reduce((a, x) => a + plan(x.top), 0);
    expect(sum(0, 0)).toBeCloseTo(35, 0);
    expect(sum(0, 3)).toBeCloseTo(44.5, 0);
  });

  it('k rozhodnutí 12-24 / bod 11: závětrná lišta jen na vyšší straně mezištítu', () => {
    const { f, r } = house();
    const gable = roofLineLengths(f.model, r).filter((l) => l.kind === 'gable');
    // Vpravo 3,5 + 3,5, vlevo 4,5 + 4,5, u mezištítu 1 + 4,5 m půdorysu.
    expect(gable.reduce((a, l) => a + l.length, 0)).toBeCloseTo((21.5 - ended) / cos(35), 3);
  });
});

describe('k rozhodnutí 12-24 / bod 10 (RV-72): dům s odskokem 500 a sklony 30° a 45°', () => {
  const house = (o: number, a = 30, b = 45) => {
    const s = (slope: number) => ({ kind: 'slope', slope, overhang: o });
    const g = { kind: 'gable', slope: 45, overhang: o };
    return roof(
      [vec(0, 0), vec(6000, 0), vec(6000, 500), vec(12000, 500), vec(12000, 8000), vec(0, 8000)],
      [s(a), g, s(b), g, s(45), g],
    );
  };

  it('k rozhodnutí 12-24 / bod 10: roviny pokryjí obrys bez děr a překryvů, v přechodu je svislý štítek', () => {
    const { geo, of } = house(0);
    // Hřeben mírnější části y = 8000 / (1 + tg 30°) = 5071,8; strmější y = (500 + 8000) / 2 = 4250.
    expect(plan(of(0).polygon)).toBeCloseTo(6 * 5.0718, 2);
    expect(plan(of(2).polygon)).toBeCloseTo(6 * 3.75, 2);
    expect(plan(of(4).polygon)).toBeCloseTo(6 * 2.9282 + 6 * 3.75, 2);
    // Štítek x = 6000: od y 1183 (výška 683), kde se roviny protnou, k hřebenům (5072; 2928) a (4250; 3750).
    const step = geo.gables.find((x) => x.edge >= geo.edges.length)!;
    const pts = step.polygon.map((p) => [Math.round(p.x), Math.round(p.y), Math.round(p.z - geo.refZ)]);
    expect(pts.sort((p, q) => p[1]! - q[1]!)).toEqual([
      [6000, 1183, 683],
      [6000, 4250, 3750],
      [6000, 5072, 2928],
    ]);
  });

  it('k rozhodnutí 12-24 / bod 10: vrstvy střechy 93 m² půdorysu v každé vrstvě, i s prohozenými sklony', () => {
    for (const [a, b] of [
      [30, 45],
      [45, 30],
    ]) {
      const { f, r } = house(0, a, b);
      const layers = [0, 1, 2, 3].map((l) =>
        roofSolidsCut(f.model, r)
          .filter((x) => x.layer === l && !x.rafter)
          .reduce((n, x) => n + plan(x.top), 0),
      );
      // Obrys 12 × 8 − 6 × 0,5 = 93 m².
      for (const n of layers) expect(Math.abs(n - 93)).toBeLessThan(0.6);
    }
  });

  it('k rozhodnutí 12-24 / bod 10: přesah štítu nad nižším okapem skončí tam, kde dosedne na sousední rovinu', () => {
    const { of } = house(500);
    // Pokles okapu 500 → přesah 45° = 500, 30° = 866; přesah štítu končí v y = 1183.
    expect(of(0).polygon.map(round)).toEqual([
      [-500, -866],
      [6500, -866],
      [6500, 1183],
      [6000, 1183],
      [6000, 5072],
      [-500, 5072],
    ]);
    expect(of(2).polygon.map(round)).toEqual([
      [6000, 0],
      [12500, 0],
      [12500, 4250],
      [6000, 4250],
      [6000, 1183],
    ]);
  });

  it('k rozhodnutí 12-24 / bod 10: dosednutí přesahu není úžlabí – bez úžlabí ve výkazu a bez úžlabní krokve', () => {
    const { f, r, geo } = house(500);
    expect(geo.lines.filter((l) => l.overlap)).toHaveLength(1);
    expect(roofLineLengths(f.model, r, geo).filter((l) => l.kind === 'valley' || l.kind === 'hip')).toEqual(
      [],
    );
    f.run('roofFrame.create', { roofId: r.id, preset: 'standing2', trussSpacing: 4000 });
    const roles = Object.values(f.model.elements).flatMap((e) => (e.category === 'beam' ? [e.role] : []));
    expect(roles).toContain('rafter');
    expect(roles.filter((x) => x === 'valley' || x === 'hip')).toEqual([]);
  });
});

it('k rozhodnutí 12-24 / bod 10: náhodné domy s odskoky vpředu i vzadu – roviny pokryjí obrys beze zbytku', () => {
  let seed = 11;
  const rnd = (n: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
  let steps = 0;
  for (let k = 0; k < 200; k++) {
    const parts = Array.from({ length: 2 + rnd(3) }, () => ({
      w: 3000 + rnd(5) * 1000,
      a: rnd(4),
      b: rnd(4),
    }));
    const x = (i: number) => parts.slice(0, i).reduce((n, p) => n + p.w, 0);
    const all = [
      ...parts.flatMap((p, i) => [vec(x(i), p.a * 500), vec(x(i + 1), p.a * 500)]),
      ...parts.flatMap((p, i) => [vec(x(i), 8000 + p.b * 500), vec(x(i + 1), 8000 + p.b * 500)]).reverse(),
    ];
    const at = (i: number) => all[(i + all.length) % all.length]!;
    const pts = all.filter((p, i) => at(i - 1).y !== p.y || at(i + 1).y !== p.y);
    const speeds = pts.map((p, i) =>
      p.x === pts[(i + 1) % pts.length]!.x ? 0 : 1 / Math.tan(((25 + rnd(5) * 5) * Math.PI) / 180),
    );
    const sk = straightSkeleton(pts, speeds);
    steps += sk.steps.length;
    const sum = pts.reduce((n, _, i) => n + loopArea(faceLoop(sk, pts, i)!), 0);
    expect(sum / signedArea(pts), JSON.stringify([pts, speeds])).toBeCloseTo(1, 4);
  }
  expect(steps).toBeGreaterThan(50);
});
