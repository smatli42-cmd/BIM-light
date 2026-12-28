// AI scénář – vikýř přes celou délku budovy (nález z praxe 2026-12-28): valbová střecha 28,6 × 19 m, 22°,
// pultový vikýř 19 310 mm se sklonem 3° v líci fasády. Dřív program širší vikýř než 12 m odmítl.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'prvky stavby 15 / nález 2026-12-28';

interface Row {
  id: string;
  parts: Record<string, string>;
  windowIds: string[];
  depth: number;
  slope: number;
  error?: string;
  settings: { width: number };
}

function house(shape: 'hip' | 'gable', length = 28600, depth = 19000) {
  const c = start();
  const types = c.ai.call<{ id: string; mark: string }[]>('roofType.list');
  const [roofId] = c.ai.call<string[]>('roof.create', {
    storeyId: c.storeyId,
    typeId: must(types.find((t) => t.mark === 'R1')).id,
    rect: { a: { x: 0, y: 0 }, b: { x: length, y: depth } },
    shape,
    slope: 22,
    refOffset: 1000,
  });
  const base = {
    roofId,
    edge: 0,
    along: length / 2,
    ...{ front: 'facade', eaveDistance: 0, width: 19310, frontHeight: 2600 },
    ...{ roofTo: 'slope', slope: 3, overhangSide: 150 },
  };
  const create = (p: Record<string, unknown> = {}) => c.ai.raw('dormer.create', { ...base, ...p });
  const list = () => c.ai.call<Row[]>('dormer.list', {});
  return { c, roofId: must(roofId), create, list };
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: vikýř 19 310 mm přes delší stranu valby je jeden prvek s celým otvorem a devíti okny`, () => {
    const { c, create, list } = house('hip');
    const r = create({ window: { count: 9, template: 'okno-2k', sill: 900 } });
    expect(r).toMatchObject({ ok: true });
    const [d] = list();
    expect(d).toMatchObject({ slope: 3, settings: { width: 19310 } });
    expect(must(d).windowIds).toHaveLength(9);
    expect(must(d).depth).toBeCloseTo(4482, -1);
    const m = c.ai.model();
    const xs = must(m.slabOpenings[must(must(d).parts['hole'])]).outline.map((q) => q.x);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([4645, 23955]);
    const front = must(m.elements[must(must(d).parts['front'])]);
    expect(front.category === 'wall' && front.path.end.x - front.path.start.x).toBeCloseTo(19310, 3);
    // Okna rovnoměrně po celé délce čela, stejná rozteč.
    const at = must(d).windowIds.map((id) => must(m.openings[id]).offset);
    const steps = at.slice(1).map((v, i) => v - must(at[i]));
    steps.forEach((s) => expect(Math.abs(s - 19310 / 9)).toBeLessThan(1));
  });

  it(`${P}: přes nároží valby vikýř nepřejde, hláška řekne největší šířku a ta projde`, () => {
    const { c, create, list } = house('hip');
    const bad = create({ width: 25000 });
    expect(bad.ok).toBe(false);
    const max = Number(/nejvýš (\d+) mm/.exec(JSON.stringify(bad))?.[1]);
    expect(max).toBeGreaterThan(19310);
    expect(max).toBeLessThan(20000);
    expect(create({ width: max, overhangSide: 0 }).ok).toBe(true);
    const dormerId = must(list()[0]).id;
    expect(c.ai.raw('dormer.update', { dormerId, width: max + 5 }).ok).toBe(false);
    // Posun k nároží se odmítne stejně.
    expect(c.ai.raw('dormer.update', { dormerId, along: 14500 }).ok).toBe(false);
    expect(must(list()[0]).settings.width).toBe(max);
  });

  it(`${P}: boční přesah přes nároží projde s upozorněním, kolik se vejde`, () => {
    const { create } = house('hip');
    expect(JSON.stringify(create({ overhangSide: 250 }))).toMatch(/přes nároží.*nejvýš 162 mm/);
    expect(JSON.stringify(house('hip').create())).not.toMatch(/přes nároží/);
  });

  it(`${P}: vikýř přes celou délku sedlové střechy 24 m, krov dostane výměny`, () => {
    const { c, roofId, create, list } = house('gable', 24000, 12000);
    c.ai.call('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 4000 });
    expect(create({ width: 24000, frontHeight: 2200 })).toMatchObject({ ok: true });
    expect(must(list()[0]).error).toBeUndefined();
    const roles = c.ai.call<{ role: string }[]>('beam.list', {}).map((b) => b.role);
    expect(roles.filter((r) => r === 'trimmer').length).toBeGreaterThan(0);
  });

  it(`${P}: krov valbové střechy s vikýřem 19 310 mm dostane výměny a střecha vikýře vlastní krokve`, () => {
    const { c, roofId, create } = house('hip');
    c.ai.call('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 4000 });
    expect(create()).toMatchObject({ ok: true });
    const roles = c.ai.call<{ role: string }[]>('beam.list', {}).map((b) => b.role);
    expect(roles.filter((r) => r === 'trimmer').length).toBeGreaterThan(0);
    expect(c.ai.call<unknown[]>('roofFrame.list', {})).toHaveLength(2);
  });
});
