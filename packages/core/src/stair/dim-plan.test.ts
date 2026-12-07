import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';

const P = 'navrh-schodiste-ai-2 5.1 / kóty v půdorysu (K5)';

interface Dim {
  id: string;
  value: number;
  kind: string;
}
interface Get {
  zones: { kind: string }[];
  flights: { length: number; width: number }[];
  landings: { zone: number; z: number }[];
}

function uStair() {
  const c = start();
  c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id] = c.ai.call<string[]>('stair.createPreset', {
    storeyId: c.storeyId,
    shape: 'U-landing',
    origin: { x: 0, y: 0 },
    direction: 0,
    turn: 'left',
    width: 1000,
    gap: 100,
  });
  return { c, id: must(id) };
}

const values = (c: ReturnType<typeof start>, ids: string[]) => {
  const all = c.ai.call<Dim[]>('dimension.list');
  return ids.flatMap((id) => all.filter((d) => d.id === id).map((d) => Math.round(d.value)));
};

describe(`${P}`, () => {
  it(`${P}: U – délka ramene a hloubka podesty, šířky ramen a zrcadlo, celkové rozměry, výška podesty`, () => {
    const { c, id } = uStair();
    const created = c.ai.call<string[]>('stair.dimension', { stairId: id });
    const v = values(c, created).sort((a, b) => a - b);
    const g = c.ai.call<Get>('stair.get', { stairId: id });
    const len = Math.round(must(g.flights[0]).length);
    // Šířky 1000, zrcadlo 100, celkem 2100; délka ramene, hloubka podesty (= šířka ramene 1000) a celkem.
    expect(v).toEqual(expect.arrayContaining([100, 1000, 1000, 2100, len, len + 1000]));
    const levels = c.ai.call<{ id: string; text: string }[]>('planLevelDim.list');
    expect(levels.map((l) => l.text)).toEqual(['+1,500']);
  });

  it(`${P}: kóty jdou se schodištěm (posun stopy) a opakované volání je nahradí`, () => {
    const { c, id } = uStair();
    const first = c.ai.call<string[]>('stair.dimension', { stairId: id, levels: false });
    const before = values(c, first);
    c.ai.call('stair.setFootprint', { stairId: id, move: { x: 500, y: 300 } });
    expect(values(c, first)).toEqual(before);
    const again = c.ai.call<string[]>('stair.dimension', { stairId: id, levels: false });
    const ids = c.ai.call<Dim[]>('dimension.list').map((d) => d.id);
    expect(ids.filter((x) => first.includes(x))).toEqual([]);
    expect(ids.filter((x) => again.includes(x))).toHaveLength(again.length);
  });

  it(`${P}: smazané schodiště smaže své kóty i výškové kóty podest`, () => {
    const { c, id } = uStair();
    c.ai.call('stair.dimension', { stairId: id });
    c.ai.call('stair.delete', { stairIds: [id] });
    expect(c.ai.call<Dim[]>('dimension.list')).toEqual([]);
    expect(c.ai.call<unknown[]>('planLevelDim.list')).toEqual([]);
    expect(c.ai.call<{ issues: unknown[] }>('model.integrity').issues).toEqual([]);
  });
  it(`${P} (kontrola K5a): kopie výškové kóty do jiného podlaží opakované okótování nesmaže`, () => {
    const { c, id } = uStair();
    c.ai.call('stair.dimension', { stairId: id });
    const [lvl] = c.ai.call<{ id: string }[]>('planLevelDim.list');
    const info = c.ai.call<{ storeys: { id: string }[] }>('project.info');
    const upper = must(info.storeys.find((x) => x.id !== c.storeyId)).id;
    const [copy] = c.ai.call<string[]>('selection.copy', {
      planLevelDimIds: [must(lvl).id],
      vector: { x: 0, y: 0, z: 0 },
      storeyId: upper,
    });
    c.ai.call('stair.dimension', { stairId: id });
    const ids = c.ai.call<{ id: string }[]>('planLevelDim.list').map((d) => d.id);
    expect(ids).toContain(must(copy));
  });

  it(`${P} (kontrola K5a): pohled jiného podlaží příkaz odmítne – kóty patří podlaží nástupu`, () => {
    const { c, id } = uStair();
    const info = c.ai.call<{ views: { id: string; storeyId: string }[] }>('project.info');
    const other = info.views.find((v) => v.storeyId !== c.storeyId);
    const r = c.ai.raw('stair.dimension', { stairId: id, viewId: must(other).id });
    expect(r.error?.message).toMatch(/jiného podlaží/);
  });
});
