// Anotace po změně zón a stupňů (fronta K5a-1, K5a-2, K5b-1): kóta, výšková kóta i popis ramene zůstanou na své
// hraně, podestě a rameni, i když se zóny přečíslují; co zanikne, příkaz ohlásí.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import type { StairZone } from './footprint.ts';

const P = 'základy 4 / anotace schodiště po změně stopy (fronta K5a-1)';
const M = 'navrh-schodiste-ai-2 E11 / úprava značky po změně stupňů (fronta K5b-1)';

const flight = (x0: number, x1: number): StairZone => ({
  kind: 'flight',
  left: [
    { x: x0, y: 1000 },
    { x: x1, y: 1000 },
  ],
  right: [
    { x: x0, y: 0 },
    { x: x1, y: 0 },
  ],
  risers: null,
});
const landing = (x0: number, x1: number, extra: { x: number; y: number }[] = []): StairZone => ({
  kind: 'landing',
  outline: [{ x: x0, y: 0 }, ...extra, { x: x1, y: 0 }, { x: x1, y: 1000 }, { x: x0, y: 1000 }],
  level: null,
});
/** Přímé schodiště: rameno 0–2400, podesta –3400, rameno –5800. */
const BASE = [flight(0, 2400), landing(2400, 3400), flight(3400, 5800)];
/** Do prvního ramene přibyla podesta 1000–1400: druhé rameno je teď zóna 4, původní podesta zóna 3. */
const SPLIT = [
  flight(0, 1000),
  landing(1000, 1400),
  flight(1400, 2400),
  landing(2400, 3400),
  flight(3400, 5800),
];

interface Ref {
  edge: number;
}
interface Drawing {
  edges: { edge: number; start: { x: number }; end: { x: number } }[];
  planMark: { breakStep?: number; labels?: Record<string, unknown>; locked?: boolean } | null;
}

function scene() {
  const c = start();
  c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const id = must(
    c.ai.call<string[]>('stair.create', {
      storeyId: c.storeyId,
      footprint: BASE,
      division: { risers: 18 },
    })[0],
  );
  const dim = (a: number, b: number) =>
    must(
      c.ai.call<string[]>('dimension.create', {
        kind: 'linear',
        viewId: c.viewId,
        refs: [a, b].map((edge) => ({ outline: 'stair', ownerId: id, edge })),
      })[0],
    );
  const level = (zone: number) =>
    must(
      c.ai.call<string[]>('planLevelDim.create', {
        storeyId: c.storeyId,
        ref: { kind: 'stair', stairId: id, zone },
        point: { x: 2900, y: 500 },
      })[0],
    );
  const zones = (z: StairZone[]) => {
    const r = c.ai.raw('stair.setFootprint', { stairId: id, zones: z });
    if (!r.ok) throw new Error(r.error?.message);
    return (r.notes ?? []).join(' ');
  };
  const drawing = () => c.ai.call<Drawing>('stair.drawing', { stairId: id });
  /** Souřadnice x obou kótovaných hran (hrany napříč ramenem mají stálé x). */
  const at = (dimId: string) => {
    const d = c.ai.call<{ id: string; refs: Ref[] }[]>('dimension.list').find((x) => x.id === dimId);
    const edges = drawing().edges;
    return d?.refs.map((r) => edges.find((e) => e.edge === r.edge)?.start.x);
  };
  const levels = () => c.ai.call<{ id: string; text: string; ref: { zone: number } }[]>('planLevelDim.list');
  return { c, id, dim, level, zones, at, levels, drawing };
}

describe(P, () => {
  it(`${P}: podesta vložená do prvního ramene nechá kóty na svých hranách, výškovou kótu na své podestě`, () => {
    const s = scene();
    const [second, whole, lvl] = [s.dim(64, 65), s.dim(0, 1), s.level(1)];
    expect(s.zones(SPLIT)).toBe('');
    expect(s.at(second)).toEqual([3400, 5800]);
    expect(s.at(whole)).toEqual([0, 2400]);
    expect(must(s.levels().find((l) => l.id === lvl)).ref.zone).toBe(3);
    // A zpátky: ubraná podesta uprostřed.
    expect(s.zones(BASE)).toBe('');
    expect(s.at(second)).toEqual([3400, 5800]);
    expect(s.at(whole)).toEqual([0, 2400]);
    expect(must(s.levels().find((l) => l.id === lvl)).ref.zone).toBe(1);
  });

  it(`${P}: kóty na zaniklé podestě zmizí s hláškou, ostatní zůstanou`, () => {
    const s = scene();
    const [second, depth] = [s.dim(64, 65), s.dim(32 + 1, 32 + 3)];
    s.level(1);
    const only = [flight(0, 2400), landing(2400, 3400), flight(3400, 5800)].slice(2);
    expect(s.zones(only)).toMatch(/zanikly: 2/);
    expect(s.at(second)).toEqual([3400, 5800]);
    expect(s.at(depth)).toBeUndefined();
    expect(s.levels()).toEqual([]);
  });

  it(`${P}: bod přidaný do obrysu podesty nepřečísluje její další hrany`, () => {
    const s = scene();
    const depth = s.dim(32 + 1, 32 + 3);
    expect(s.at(depth)).toEqual([3400, 2400]);
    expect(s.zones([must(BASE[0]), landing(2400, 3400, [{ x: 2900, y: -200 }]), must(BASE[2])])).toBe('');
    expect(s.at(depth)).toEqual([3400, 2400]);
  });

  it(`${P}: posunuté schodiště a delší rameno drží kóty na týchž hranách`, () => {
    const s = scene();
    const [first, depth] = [s.dim(0, 1), s.dim(32 + 1, 32 + 3)];
    // Posun přesně o hloubku podesty: stará zadní hrana padne na novou přední.
    s.c.ai.call('stair.setFootprint', { stairId: s.id, move: { x: 1000, y: 0 } });
    expect(s.at(depth)).toEqual([4400, 3400]);
    s.c.ai.call('stair.setFootprint', { stairId: s.id, zone: 1, length: 2200 });
    expect(s.at(first)).toEqual([1000, 3200]);
  });

  it('navrh-schodiste-ai-2 5.1 / výšková kóta nepostavitelného schodiště (fronta K5a-2): zůstane a po opravě ukáže výšku', () => {
    const s = scene();
    s.zones(BASE.map((z) => (z.kind === 'landing' ? { ...z, level: 1500 } : z)));
    const lvl = s.level(1);
    const text = must(s.levels()[0]).text;
    const height = (h: number) => s.c.ai.call('storey.update', { storeyId: s.c.storeyId, height: h });
    height(1400);
    expect(must(s.levels()[0]).text).not.toBe(text);
    expect(s.levels().map((l) => l.id)).toEqual([lvl]);
    height(3000);
    expect(must(s.levels()[0]).text).toBe(text);
  });
});

describe(M, () => {
  it(`${M}: popis ramene jde se svým ramenem, i když před ním přibylo jiné`, () => {
    const s = scene();
    s.c.ai.call('stair.setPlanMark', { stairId: s.id, label: { run: 1, across: 300 }, locked: true });
    expect(s.zones(SPLIT)).toBe('');
    expect(s.drawing().planMark).toEqual({
      labels: { 2: { along: 0, across: 300, angle: 0 } },
      locked: true,
    });
    expect(s.zones([must(BASE[0])])).toMatch(/rameno zaniklo i s ručním posunem/);
    expect(s.drawing().planMark).toBeNull();
  });

  it(`${M}: zlom na stupni, který po změně počtu není, se zruší s hláškou`, () => {
    const s = scene();
    s.c.ai.call('stair.setPlanMark', { stairId: s.id, breakStep: 17, breakAngle: 20 });
    const r = s.c.ai.raw('stair.setDivision', { stairId: s.id, risers: 16 });
    expect((r.notes ?? []).join(' ')).toMatch(/stupeň 17 už není/);
    expect(s.drawing().planMark).toEqual({ breakAngle: 20 });
    s.c.ai.call('stair.setPlanMark', { stairId: s.id, breakStep: 5 });
    const r2 = s.c.ai.raw('stair.setDivision', { stairId: s.id, risers: 18 });
    expect(r2.notes ?? []).toEqual([]);
    expect(s.drawing().planMark?.breakStep).toBe(5);
  });
});
