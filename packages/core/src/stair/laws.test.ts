// Zákony schodiště na všech ukázkách (revize 12-29): výšky stupňů dají dohromady výšku podlaží, podesty leží
// v úrovni svého stupně, podchodná výška a délka madla přepočítané jinou cestou, než je počítá program.
import { describe, expect, it } from 'vitest';
import { dist } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { allRailings, railingGeometry } from '../railing/geometry.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { must } from '../ai/scenario-helpers.ts';
import { stairCutIn } from './draw-view.ts';
import { allStairs, stairGeometry, type StairGeometry } from './geometry.ts';
import { stairHeadroom } from './headroom.ts';
import { defaultStairType } from './library.ts';
import { stairNumberOffset } from './numbering.ts';
import { stairSolids } from './solids.ts';
import { testEditor } from './test-editor.ts';
import type { Model } from '../model/types.ts';

const KEYS = SAMPLES.map((s) => s.key).filter((k) => k.startsWith('schodiste') || k === 'dum');
const load = (key: string) => buildSample(must(SAMPLES.find((s) => s.key === key)), sequentialIds());
const geos = (m: Model): StairGeometry[] =>
  allStairs(m).flatMap((s) => {
    const g = stairGeometry(m, s);
    return typeof g === 'string' ? [] : [g];
  });

describe('navrh-schodiste-2 / 2.4: stupně dají výšku', () => {
  it.each(KEYS)('navrh-schodiste-2 / 2.4: %s – součet výšek, úrovně stupňů a podest', (key) => {
    for (const g of geos(load(key))) {
      const steps = g.skeleton.steps;
      expect(steps.map((x) => x.number)).toEqual(steps.map((_, i) => i + 1));
      let z = g.bottom;
      for (const x of steps) {
        z += x.rise;
        expect(x.rise).toBeGreaterThan(0);
        expect(x.z).toBeCloseTo(z, 3);
      }
      expect(z).toBeCloseTo(g.top, 3);
      expect(steps).toHaveLength(g.steps.risers);
      const runs = g.layout.runs;
      expect(runs.reduce((n, r) => n + r.risers, 0)).toBe(steps.length);
      for (const r of runs) expect(r.edges).toHaveLength(r.treads + 1);
      // Podesta leží v úrovni některého stupně a žádné těleso nepřeční přes výstup.
      for (const l of g.layout.landings)
        expect(Math.min(...[g.bottom, ...steps.map((x) => x.z)].map((v) => Math.abs(v - l.z)))).toBeLessThan(
          1,
        );
      // Vřeteno jde nad výstup (madlo se k němu kotví).
      const parts = stairSolids(g).filter((b) => !b.key.includes(':member:'));
      const tops = parts.flatMap((b) => b.faces.flatMap((f) => f.map((p) => p.z)));
      expect(Math.max(...tops)).toBeLessThan(g.top + 1 + sideAbove(g));
    }
  });

  it.each(KEYS)('katalog-schodiste 30: %s – délka zábradlí je délka jeho trasy', (key) => {
    const m = load(key);
    for (const r of allRailings(m)) {
      const g = railingGeometry(m, r);
      if (typeof g === 'string') continue;
      let [plan, real] = [0, 0];
      g.path.slice(1).forEach((q, i) => {
        const p = must(g.path[i]);
        plan += dist(p, q);
        real += Math.hypot(dist(p, q), q.z - p.z);
      });
      expect(g.lengths.plan).toBeCloseTo(plan, 3);
      expect(g.lengths.real).toBeCloseTo(real, 3);
      expect(real).toBeGreaterThanOrEqual(plan);
    }
  });
});

/** O kolik smí boční schodnice přečnívat nad hranu stupně (nastavení dílu). */
const sideAbove = (g: StairGeometry) =>
  Math.max(500 * Number(g.type.structure === 'stringers' || !!g.type.assembly), 0);

function straight(over: Record<string, unknown> = {}) {
  const e = testEditor();
  const [upper = ''] = e.call<string[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = e.call<string[]>('stair.createPreset', {
    storeyId: e.storeyId,
    shape: 'straight',
    origin: { x: 0, y: 0 },
    width: 1000,
    ...over,
  });
  const stair = () => must(e.model().stairs[id]);
  const geo = () => {
    const g = stairGeometry(e.model(), stair());
    if (typeof g === 'string') throw new Error(g);
    return g;
  };
  return { ...e, upper, id, stair, geo };
}

describe('katalog-schodiste 15: podchodná výška', () => {
  const type = (s: { model(): Model }) => Object.values(s.model().slabTypes)[0];
  const slab = (x0: number, x1: number, y0 = -2000, y1 = 2000) => [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];

  it('katalog-schodiste 15: deska nad částí ramene – nejhorší je poslední stupeň pod ní', () => {
    const s = straight();
    // Pod deskou jsou přední hrany stupňů po 296 mm do x = 1500: k = 0 … 5 (6. stupeň, z = 6 × 166,67 = 1000).
    s.call('slab.create', { storeyId: s.upper, typeId: must(type(s)).id, outline: slab(-3000, 1500) });
    const lv = slabLevels(s.model(), must(allSlabs(s.model())[0]));
    const head = (m: Model) => {
      const h = stairHeadroom(m, s.geo().layout, 'new');
      return [h.at, Math.round(h.min ?? 0)];
    };
    expect(head({ ...s.model(), slabOpenings: {} })).toEqual([6, Math.round(lv.bottom - 1000)]);
    // S otvorem, který schodiště vyřízlo samo, zbývá pod deskou jen stupeň s dostatečnou výškou (≥ 1500 + 750 / cos α).
    const slope = Math.atan(3000 / 18 / 296);
    const under = [1, 2, 3, 4, 5, 6].filter(
      (k) => lv.bottom - (k * 3000) / 18 >= 1500 + 750 / Math.cos(slope),
    );
    expect(head(s.model())).toEqual([
      Math.max(...under),
      Math.round(lv.bottom - (Math.max(...under) * 3000) / 18),
    ]);
  });

  it('katalog-schodiste 15: deska vedle ramene výšku neomezí', () => {
    const s = straight();
    s.call('slab.create', {
      storeyId: s.upper,
      typeId: must(type(s)).id,
      outline: slab(-3000, 9000, 600, 3000),
    });
    expect(stairHeadroom(s.model(), s.geo().layout, 'new')).toEqual({ min: null, at: null });
  });
});

describe('navrh-schodiste-2: pohledy, číslování a typy', () => {
  it('katalog-schodiste E12: schodiště je vidět jen v podlaží nástupu a v tom, kam vede', () => {
    const s = straight();
    const [third = ''] = s.call<string[]>('storey.create', { name: '3.NP', elevation: 6000, height: 3000 });
    const cut = (storeyId: string) => {
      const v = must(Object.values(s.model().views).find((x) => x.storeyId === storeyId));
      return stairCutIn(s.model(), s.stair(), v, s.geo().bottom, s.geo().top);
    };
    expect(typeof cut(s.storeyId)).toBe('number');
    expect([cut(s.upper), cut(third)]).toEqual([null, undefined]);
  });

  it('navrh-schodiste-ai-2 K1c: čísla stupňů navazují jen u schodiště přímo nad, ne vedle', () => {
    const s = straight();
    const up = (origin: { x: number; y: number }) => {
      const [id = ''] = s.call<string[]>('stair.createPreset', {
        storeyId: s.upper,
        shape: 'straight',
        origin,
        width: 1000,
      });
      const x = must(s.model().stairs[id]);
      return stairNumberOffset(s.model(), x, stairGeometry(s.model(), x) as StairGeometry);
    };
    expect([up({ x: 0, y: 0 }), up({ x: 0, y: 5000 }), up({ x: 9000, y: 0 })]).toEqual([18, 0, 0]);
  });

  it('navrh-schodiste-2: nové schodiště dostane výchozí typ, i když v projektu není první', () => {
    const s = straight();
    const m = s.model();
    const { typeId } = defaultStairType(m, sequentialIds());
    const rest = Object.entries(m.stairTypes).filter(([id]) => id !== typeId);
    expect(rest.length).toBeGreaterThan(0);
    const turned = { ...m, stairTypes: Object.fromEntries([...rest, [typeId, must(m.stairTypes[typeId])]]) };
    expect(defaultStairType(turned, sequentialIds()).typeId).toBe(typeId);
  });
});

describe('fronta K1a-3: špendlíky stupňů a vlastní obrys', () => {
  const pin = (x: number) => [
    { x, y: 500 },
    { x, y: -500 },
  ];

  it('fronta K1a-3: připíchnuté hrany se nesmějí předběhnout', () => {
    const s = straight();
    const [a, b] = [s.geo().skeleton.steps[5], s.geo().skeleton.steps[3]].map((x) => must(x).front[0].x);
    s.call('stair.setStep', { stairId: s.id, step: 6, riserLine: pin(must(a) + 20) });
    expect(s.raw('stair.setStep', { stairId: s.id, step: 4, riserLine: pin(must(b) + 10) }).ok).toBe(true);
    const r = s.raw('stair.setStep', { stairId: s.id, step: 4, riserLine: pin(must(a) + 60) });
    expect(r.error?.message).toMatch(/nejde dodržet/);
  });

  it('navrh-schodiste-ai-2 / 3 stair.setStep: vlastní obrys nechá stupnici její materiál', () => {
    for (const key of ['schodiste-konstrukce', 'schodiste-skladby']) {
      const m = load(key);
      for (const s of allStairs(m)) {
        const mats = (x: Model) => {
          const g = stairGeometry(x, must(x.stairs[s.id]));
          if (typeof g === 'string') throw new Error(g);
          const own = stairSolids(g).filter((b) => /^run:1:(tread:2|step:2:tread)(:|$)/.test(b.key));
          return [...new Set(own.map((b) => b.materialId ?? g.type.materialId))].sort();
        };
        const e = new Editor(m, {
          registry: createCoreRegistry(),
          newId: sequentialIds(900),
        });
        const r = e.execute('stair.setStep', { stairId: s.id, step: 2, extend: { left: 100 } });
        expect(r.ok).toBe(true);
        // Stupeň monolitu je dřív součást desky ramene, nemá co porovnat.
        if (mats(m).length) expect(mats(e.model), `${key} ${s.id}`).toEqual(mats(m));
      }
    }
  });
});
