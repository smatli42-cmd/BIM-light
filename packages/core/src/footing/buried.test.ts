// Pas, který by celý ležel v jiném základu (fronta R1225-1): Založit pod stěnami ho nezaloží a řekne to,
// kontrola modelu ohlásí pas, který tvar ztratil až později.
import { describe, expect, it } from 'vitest';
import type { CheckIssue } from '../check/walls.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { aiClient } from '../testing/ai-client.ts';
import type { Wall } from '../wall/types.ts';
import { foundation } from './index.ts';

const N = 'fronta R1225-1';
const PARAMS = { bottom: -1300, typeId: 'strip-600-blocks' };

function house() {
  const ai = aiClient(buildSample(findSample('zaklady') as Sample, sequentialIds()));
  const outer = Object.values(ai.model().elements).find((e): e is Wall => e.category === 'wall')!;
  /** Obdélník stěn od rohu domu; dům má 10 800 × 7 900. */
  const rectangle = (x: number, y: number) =>
    ai.call<string[]>('wall.rectangle', {
      ...{ storeyId: outer.storeyId, typeId: outer.typeId },
      ...{ a: { x: 0, y: 0 }, b: { x, y } },
    });
  const shapeless = () => foundation(ai.model()).filter((s) => !s.bodies.length);
  const issues = () => ai.call<CheckIssue[]>('model.check').filter((i) => i.kind.startsWith('footing'));
  const total = () => ai.call<{ total: { concrete: number } }>('foundation.list').total.concrete;
  return { ai, rectangle, shapeless, issues, total };
}

describe(`${N}: pas bez tvaru`, () => {
  it(`${N}: stěny zčásti přes stávající – založí se jen pasy s tvarem, ostatní příkaz vyjmenuje`, () => {
    const h = house();
    h.rectangle(5000, 4000);
    const r = h.ai.raw('foundation.createUnderWalls', PARAMS);
    expect(h.shapeless()).toEqual([]);
    expect(r.result).toHaveLength(2);
    expect(r.notes?.join()).toMatch(
      /^Stěny „\S+ 465“, „\S+ 465“ pas nedostaly: celý by ležel v jiném základu\./,
    );
    // Stěna na cizím pasu základ má, kontrola ji nehlásí a nenabízí založit pas bez tvaru.
    expect(h.issues().filter((i) => i.kind === 'footingMissing')).toEqual([]);
  });

  it(`${N}: všechny stěny přes stávající – příkaz skončí vysvětlením a model nezmění`, () => {
    const h = house();
    h.rectangle(10800, 7900);
    const before = h.ai.model();
    const r = h.ai.raw('foundation.createUnderWalls', PARAMS);
    expect(r.error?.message).toMatch(/pas nedostaly: celý by ležel v jiném základu/);
    expect(h.ai.model()).toBe(before);
    expect(h.issues()).toEqual([]);
  });

  it(`${N}: pas, který tvar ztratí posunem stěny, hlásí kontrola; oprava ho smaže a beton se nezmění`, () => {
    const h = house();
    const total = h.total();
    const storeyId = Object.values(h.ai.model().footings)[0]!.storeyId;
    const line = (y: number) => ({ kind: 'line', start: { x: 2000, y }, end: { x: 6000, y } });
    const [id = ''] = h.ai.call<string[]>('footing.create', { storeyId, ...PARAMS, path: line(-3000) });
    expect(h.issues().filter((i) => i.kind === 'footingBuried')).toEqual([]);
    const south = h.ai
      .call<{ footings: { id: string; wallPlace: string }[] }>('foundation.list')
      .footings.find((f) => f.wallPlace === 'jižní')!;
    const y = foundation(h.ai.model()).find((s) => s.footing.id === south.id)!.axis.start.y;
    h.ai.call('selection.move', { footingIds: [id], vector: { x: 0, y: y + 3000 } });
    expect(h.shapeless().map((s) => s.footing.id)).toEqual([id]);
    const [issue, ...rest] = h.issues();
    expect(rest).toEqual([]);
    expect(issue).toMatchObject({
      kind: 'footingBuried',
      wallIds: [id],
      message: 'Pas Z1 nemá vlastní tvar: celý leží v jiném základu.',
    });
    h.ai.call(issue!.fix!.command, { ...issue!.fix!.params });
    expect(h.issues()).toEqual([]);
    expect(h.total()).toBe(total);
  });

  it.each(['zaklady', 'zaklady-dum', 'zaklady-typy', 'zaklady-kontrola', 'zaklady-patky'])(
    `${N}: ukázka %s nemá základ bez tvaru`,
    (key) => {
      const m = buildSample(findSample(key) as Sample, sequentialIds());
      expect(foundation(m).filter((s) => !s.bodies.length)).toEqual([]);
    },
  );
});
