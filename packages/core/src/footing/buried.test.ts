// Pas, který by celý ležel v jiném základu (fronta R1225-1): Založit pod stěnami ho nezaloží a řekne to,
// kontrola modelu ohlásí pas, který tvar ztratil až později.
import { describe, expect, it } from 'vitest';
import type { CheckIssue } from '../check/walls.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { aiClient } from '../testing/ai-client.ts';
import type { Wall } from '../wall/types.ts';
import { excavations, foundation, foundationBill, totalQuantities } from './index.ts';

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

  it(`${N}: footing.create pas bez tvaru odmítne stejnou hláškou jako Založit pod stěnami`, () => {
    const h = house();
    const walls = h.rectangle(5000, 4000);
    const said = walls.map((wallId) => h.ai.raw('footing.create', { wallId, ...PARAMS }).error?.message);
    // Pasy, kterým kus vlastního tvaru zbyl, vznikly; západní celý leží v západním pasu domu.
    expect(said.filter(Boolean)).toHaveLength(1);
    expect(said[3]).toMatch(/^Stěna „západní 465“ pas nedostala: celý by ležel v jiném základu\./);
    expect(h.shapeless()).toEqual([]);
    const before = h.ai.model();
    const f = foundation(before).find((s) => s.wall && s.ends.start === 'joined')!;
    const mid = { x: (f.axis.start.x + f.axis.end.x) / 2, y: (f.axis.start.y + f.axis.end.y) / 2 };
    const at = { storeyId: f.footing.storeyId, at: mid, top: { at: 'level', offset: -850 }, bottom: -1200 };
    expect(h.ai.raw('footing.create', at).error?.message).toMatch(/^Patka nevznikla: celá by ležela/);
    expect(h.ai.model()).toBe(before);
  });

  it(`${N}: bouraný základ novému beton nebere – nová stěna na místě bourané dostane svůj pas`, () => {
    const h = house();
    const old = foundation(h.ai.model())[0]!;
    const { storeyId, typeId, path } = old.wall!;
    const sides = (id: string) =>
      foundationBill(h.ai.model(), () => true).find((x) => x.id === id && x.sides)?.sides ?? 0;
    const was = sides(old.footing.id);
    h.ai.call('wall.setProperties', { wallIds: [old.wall!.id], status: 'demolished' });
    // Pas bourané stěny se bourá s ní.
    expect(h.ai.model().footings[old.footing.id]!.status).toBe('demolished');
    const [wall = ''] = h.ai.call<string[]>('wall.create', { storeyId, typeId, path });
    h.ai.call('footing.create', { wallId: wall, ...PARAMS });
    const made = foundation(h.ai.model()).find((s) => s.wall?.id === wall)!;
    const volume = (s: typeof made) => totalQuantities([s]).concrete;
    expect(made.footing.status).toBe('new');
    expect(volume(made)).toBeGreaterThan(2);
    // Boky a výkop počítají jen nový pas, jako by bouraný nebyl.
    // (na 0,1 m² – zbytek zaokrouhlení nese jiný řádek)
    expect(Math.abs(sides(made.footing.id) - was)).toBeLessThan(0.1);
    expect(excavations(h.ai.model()).flatMap((e) => e.sourceIds)).not.toContain(old.footing.id);
    // Bouraný zůstává ve výpočtu se svým vlastním tvarem.
    expect(volume(foundation(h.ai.model()).find((s) => s.footing.id === old.footing.id)!)).toBeGreaterThan(2);
  });

  it.each(['zaklady', 'zaklady-dum', 'zaklady-typy', 'zaklady-kontrola', 'zaklady-patky'])(
    `${N}: ukázka %s nemá základ bez tvaru`,
    (key) => {
      const m = buildSample(findSample(key) as Sample, sequentialIds());
      expect(foundation(m).filter((s) => !s.bodies.length)).toEqual([]);
    },
  );
});
