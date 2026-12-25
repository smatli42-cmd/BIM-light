// Zkosený tvar základu (docs/navrh-zaklady.md, tvar části, 3.8 a kap. 5): akceptační body v jádru proti ručnímu výpočtu.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { sectionFrame } from '../section/frame.ts';
import { footingSolids3d, shownFootings } from '../solids-3d/footing-solids.ts';
import {
  excavations,
  footingLines,
  footingQuantities,
  foundation,
  foundationBill,
  mergedOutline,
  type FootingSolved,
} from './index.ts';
import { hullEdges } from './hull-edges.ts';
import { loftAt } from './loft.ts';
import { footingCut } from './section.ts';

const N = 'navrh-zaklady zkosený tvar';
type F = ReturnType<typeof fixture>;

/** Materiál betonu a typ pasu 800 → 400: svislá část 300, zkosení 300, bez bednění. */
function taper(f: F, patch: Record<string, unknown> = {}, from = 'strip-400'): string {
  const [id = ''] = f.run('footingType.create', { from, name: 'Zkosený' });
  const part = f.model.footingTypes[id]!.parts[0]!;
  f.run('footingType.update', {
    typeId: id,
    endExtension: 0,
    parts: [
      {
        ...part,
        profile: 'taper',
        width: { fixed: 800 },
        topWidth: { fixed: 400 },
        height: 'rest',
        taperHeight: 300,
        ...patch,
      },
    ],
  });
  return id;
}
const line = (f: F, typeId: string, a: Vec2, b: Vec2, bottom = -900) =>
  f.run('footing.create', {
    storeyId: f.storeyId,
    typeId,
    path: { kind: 'line', start: a, end: b },
    top: { at: 'level', offset: -300 },
    bottom,
  });
const list = (f: F): readonly FootingSolved[] => foundation(f.model);
const concrete = (f: F) => list(f).reduce((t, s) => t + footingQuantities(s).concrete, 0);
const p = (x: number, y: number) => ({ x, y });

/**
 * Výšky, ve kterých se tělesa překrývají nebo mezi nimi zůstala díra: v každé výšce součet ploch těles = plocha
 * sjednocení = plocha sjednocení obrysů pasů spočítaných přímo v té výšce.
 */
function gaps(f: F): string[] {
  const bodies = list(f).flatMap((s) => s.bodies);
  return Array.from({ length: 23 }, (_, i) => -899 + i * 27).flatMap((z) => {
    const at = bodies.filter((b) => b.z0 < z && b.z1 > z).map((b) => loftAt(b, z));
    const sum = at.reduce((t, x) => t + polygonsArea(x), 0);
    const all = mergedOutline(at.map((shape) => ({ shape })));
    const holes = all.reduce((t, x) => t + x.holes.length, 0);
    const bad = Math.abs(sum - polygonsArea(all)) > 60 || all.length !== 1 || holes;
    return bad ? [`${z}: součet ${sum}, obrys ${polygonsArea(all)}, kusů ${all.length}, děr ${holes}`] : [];
  });
}

describe(`${N}: pas`, () => {
  it(`${N}: rovný pas 5 m má průřez 0,8 × 0,3 + (0,8 + 0,4) / 2 × 0,3 = 0,42 m²`, () => {
    const f = fixture();
    line(f, taper(f), p(0, 0), p(5000, 0));
    expect(concrete(f)).toBeCloseTo(0.42 * 5, 6);
    const [s] = list(f);
    expect(s!.bodies.map((b) => [b.z0, b.z1, !!b.top])).toEqual([
      [-600, -300, true],
      [-900, -600, false],
    ]);
  });

  it(`${N}: roh, T a kříž se nepočítají dvakrát`, () => {
    // Pás šířky w po výšce: roh L z os dlouhých a, b má plochu w(a + b); T ubere w²/2; kříž w².
    const mean = (g: (w: number) => number) => 0.3 * g(0.8) + (0.3 / 6) * (g(0.8) + 4 * g(0.6) + g(0.4));
    const L = fixture();
    const t = taper(L);
    line(L, t, p(0, 0), p(5000, 0));
    line(L, t, p(5000, 0), p(5000, 4000));
    expect(concrete(L)).toBeCloseTo(
      mean((w) => w * 9),
      5,
    );
    const T = fixture();
    const u = taper(T);
    line(T, u, p(0, 0), p(6000, 0));
    line(T, u, p(3000, 0), p(3000, 4000));
    expect(concrete(T)).toBeCloseTo(
      mean((w) => w * 10 - (w * w) / 2),
      5,
    );
  });

  it(`${N}: rohy, T a styky s jiným tvarem jsou v každé výšce bez děr a přesahů`, () => {
    const cases: [string, Vec2[][]][] = [
      [
        'šikmý roh',
        [
          [p(0, 0), p(5000, 0)],
          [p(5000, 0), p(8000, 3000)],
        ],
      ],
      [
        'ostrý roh',
        [
          [p(0, 0), p(5000, 0)],
          [p(5000, 0), p(1500, 2500)],
        ],
      ],
      [
        'kříž',
        [
          [p(0, 0), p(6000, 0)],
          [p(3000, -3000), p(3000, 4000)],
        ],
      ],
      [
        'tři v rohu',
        [
          [p(0, 0), p(5000, 0)],
          [p(5000, 0), p(5000, 4000)],
          [p(5000, 0), p(9000, 0)],
        ],
      ],
    ];
    for (const other of ['strip-400', 'strip-800-step', 'taper'])
      for (const [name, paths] of cases)
        for (const swap of [false, true]) {
          const f = fixture();
          const own = taper(f);
          const second = other === 'taper' ? own : other;
          paths.forEach(([a, b], i) => line(f, (i === 0) !== swap ? own : second, a!, b!));
          expect(gaps(f), `${name}, ${other}${swap ? ' obráceně' : ''}`).toEqual([]);
        }
  });
});

describe(`${N}: patka, odskok, oblouk`, () => {
  it(`${N}: patka 1200 × 1000 → 500 × 400, zkosení 300, výška 700: komolý jehlan nad kvádrem`, () => {
    const f = fixture();
    const typeId = taper(
      f,
      {
        width: { fixed: 1200 },
        length: 1000,
        topWidth: { fixed: 500 },
        topLength: 400,
        height: 700,
      },
      'pad-500',
    );
    f.run('footing.create', { storeyId: f.storeyId, typeId, at: p(0, 0), angle: 30 });
    // Kvádr 1,2 × 1,0 × 0,4 + jehlan 0,3 / 6 × (dole + 4 × uprostřed + nahoře).
    const pyramid = (0.3 / 6) * (1.2 + 4 * 0.85 * 0.7 + 0.5 * 0.4);
    expect(concrete(f)).toBeCloseTo(0.48 + pyramid, 5);
  });

  it(`${N}: zkosení přes celou výšku nemá svislou část; vyšší pas přidá výšku svislé části`, () => {
    const f = fixture();
    line(f, taper(f, { height: 300 }), p(0, 0), p(1000, 0), -600);
    expect(concrete(f)).toBeCloseTo(0.6 * 0.3, 6);
    const g = fixture();
    line(g, taper(g, { height: 300 }), p(0, 0), p(1000, 0), -1000);
    expect(concrete(g)).toBeCloseTo(0.6 * 0.3 + 0.8 * 0.4, 6);
  });

  it(`${N}: odskok s překrytím drží zkosení u horního líce`, () => {
    const f = fixture();
    const [id = ''] = line(f, taper(f), p(0, 0), p(6000, 0));
    f.run('footing.addStep', { footingId: id, at: 3000, drop: 300 });
    // Horní část (svislá 300 + zkosení 300) po celé délce, pod ní druhá polovina o 300 hlubší.
    expect(concrete(f)).toBeCloseTo(0.42 * 6 + 0.8 * 0.3 * 3, 5);
    expect(gaps(f)).toEqual([]);
  });

  it(`${N}: obloukový pas má objem průřez × délka středu`, () => {
    const f = fixture();
    f.run('footing.create', {
      storeyId: f.storeyId,
      typeId: taper(f),
      path: { kind: 'arc', start: p(0, 0), end: p(8000, 0), bulge: 0.5 },
      top: { at: 'level', offset: -300 },
      bottom: -900,
    });
    const [s] = list(f);
    const theta = 4 * Math.atan(0.5);
    const r = 4000 / Math.sin(theta / 2);
    expect(footingQuantities(s!).concrete).toBeCloseTo((0.42 * r * theta) / 1000, 2);
    expect(s!.bodies.length).toBe(2);
  });

  it.each([1500, 2500, 12000])(`${N}: oblouk o poloměru %i má hladký bok, žádné schody`, (R) => {
    const f = fixture();
    f.run('footing.create', {
      ...{ storeyId: f.storeyId, typeId: taper(f, { width: { fixed: 1200 } }), bottom: -900 },
      path: { kind: 'arc', start: p(R, 0), end: p(0, R), bulge: Math.tan(Math.PI / 8) },
      top: { at: 'level', offset: -300 },
    });
    expect(list(f)[0]!.bodies.map((b) => [b.z0, b.z1, !!b.top])).toEqual([
      [-600, -300, true],
      [-900, -600, false],
    ]);
  });
});

describe(`${N}: prostup, výkop, bednění, řez, půdorys, 3D`, () => {
  const strip = (patch: Record<string, unknown> = {}) => {
    const f = fixture();
    const [id = ''] = line(f, taper(f, patch), p(0, 0), p(5000, 0));
    return { f, id };
  };

  it(`${N}: prostup ve zkosení ubere jen beton, který v jeho výšce je`, () => {
    const { f, id } = strip();
    f.run('footing.addOpening', {
      footingId: id,
      at: 2500,
      shape: 'rect',
      width: 200,
      height: 300,
      bottom: -600,
    });
    // Dno prostupu −600 = začátek zkosení, vršek −300: průměrná šířka 0,6.
    expect(concrete(f)).toBeCloseTo(0.42 * 5 - 0.2 * 0.3 * 0.6, 5);
  });

  it(`${N}: bednění boků počítá šikmou plochu ve skutečném sklonu, čela jako průřez`, () => {
    const { f } = strip();
    const [row] = foundationBill(f.model, () => true);
    const slope = Math.hypot(0.2, 0.3);
    expect(row!.concrete).toBeCloseTo(2.1, 2);
    expect(row!.sides).toBeCloseTo(2 * 5 * (0.3 + slope) + 2 * 0.42, 1);
    expect(row!.length).toBeCloseTo(5, 2);
    expect(row!.size).toBe('800 × 600');
  });

  it(`${N}: zásypu ubere výkop skutečný objem pasu a dno má celou šířku`, () => {
    const { f } = strip();
    const [e] = excavations(f.model);
    expect(e!.structures).toBeCloseTo(2.1, 5);
    expect(e!.area).toBeCloseTo(0.8 * 5e6, 0);
  });

  it(`${N}: řez napříč je lichoběžník na obdélníku, půdorys má obrys a dvě hrany zkosení`, () => {
    const { f, id } = strip();
    const frame = sectionFrame({
      points: [p(2500, -2000), p(2500, 2000)],
      direction: 'left',
      depth: null,
    } as never);
    const [cut] = footingCut(list(f)[0]!, frame, null);
    const pts = cut!.shapes[0]!.outer.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`).sort();
    expect(pts).toEqual(['1600,-600', '1600,-900', '1800,-300', '2200,-300', '2400,-600', '2400,-900']);
    const lines = footingLines(f.model).filter((l) => l.footingId === id);
    const text = (role: string) =>
      lines.filter((l) => l.role === role).map((l) => l.points.map((q) => [q.x, q.y]));
    expect(text('outline')).toHaveLength(1);
    expect(text('hidden')).toEqual([]);
    const tops = text('top')
      .flat()
      .map((q) => q[1]);
    expect(new Set(tops)).toEqual(new Set([200, -200]));
  });

  it(`${N}: v rohu je v půdorysu nároží a úžlabí, žádná spára mezi pasy`, () => {
    const f = fixture();
    const t = taper(f);
    line(f, t, p(0, 0), p(5000, 0));
    line(f, t, p(5000, 0), p(5000, 4000));
    const segs = footingLines(f.model)
      .filter((l) => l.role === 'top')
      .flatMap((l) => l.points.slice(1).map((q, i) => [l.points[i]!, q] as const));
    const skew = segs.filter(([a, b]) => Math.abs(a.x - b.x) > 1 && Math.abs(a.y - b.y) > 1);
    const key = skew
      .map(([a, b]) =>
        [a, b]
          .map((q) => `${Math.round(q.x)},${Math.round(q.y)}`)
          .sort()
          .join(' '),
      )
      .sort();
    expect(key).toEqual(['4600,400 4800,200', '5200,-200 5400,-400']);
  });

  it(`${N}: síť ve 3D je uzavřená a má objem pasu`, () => {
    const f = fixture();
    const t = taper(f);
    line(f, t, p(0, 0), p(6000, 0));
    line(f, t, p(3000, 0), p(3000, 4000));
    const view = f.model.views[f.viewId]!;
    const solids = shownFootings(f.model, view).flatMap((x) => footingSolids3d(f.model, x));
    const volume = solids.reduce((v, s) => v + meshVolume(s.mesh ?? []), 0) / 1e9;
    expect(volume).toBeCloseTo(concrete(f), 5);
    // Vodorovná hrana v místě začátku zkosení vede jen po bocích, ne napříč styku v T.
    const edges = solids.flatMap((s) => s.edges ?? []);
    const cross = Array.from({ length: edges.length / 6 }, (_, i) => edges.slice(i * 6, i * 6 + 6)).filter(
      ([x0 = 0, y0 = 0, , x1 = 0, y1 = 0]) =>
        Math.min(x0, x1) < 2700 && Math.max(x0, x1) > 3300 && y0 > 100 && y0 < 3900 && y0 === y1,
    );
    expect(cross).toEqual([]);
  });
});

/** Objem uzavřené sítě trojúhelníků. */
function meshVolume(m: readonly number[]): number {
  let v = 0;
  for (let i = 0; i + 8 < m.length; i += 9) {
    const [a, b, c, d, e, g, h, k, l] = m.slice(i, i + 9) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    v += (a * (e * l - g * k) - b * (d * l - g * h) + c * (d * k - e * h)) / 6;
  }
  return v;
}

describe(`${N}: roh pasů v různé hloubce`, () => {
  it(`${N}: pas o 250 mm hlubší se v rohu spojí bez děr a v půdorysu nezůstanou falešné šikmé čáry`, () => {
    const f = fixture();
    const id = taper(f);
    line(f, id, p(0, 0), p(6000, 0));
    line(f, id, p(6000, 0), p(6000, 5000), -1150);
    line(f, id, p(3000, 0), p(3000, 4000));
    expect(gaps(f)).toEqual([]);
    const skew = [...hullEdges(f.model, false).values()].flat().filter((e) => {
      const [dx, dy] = [Math.abs(e.a.x - e.b.x), Math.abs(e.a.y - e.b.y)];
      return dx > 1 && dy > 1 && Math.abs(dx - dy) > 1;
    });
    expect(skew).toEqual([]);
  });
});
