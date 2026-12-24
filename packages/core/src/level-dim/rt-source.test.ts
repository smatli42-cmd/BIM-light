// Kóta rostlého terénu „z terénu / ručně“ a kóta na čáře terénu v řezu a pohledu (navrh-teren T1b, bod 5–6; 3.9).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { modelCheck } from '../queries/check.ts';
import { levelDimList, planLevelDimList } from '../queries/level-dims.ts';
import { fixture } from '../testing/fixture.ts';
import { levelTargets } from './targets.ts';
import { groundZ } from '../terrain/drawing/ground-z.ts';
import { heightAtLocal } from '../terrain/height.ts';

const GEOREF = { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 };
/** Svah `percent` % k západu; v počátku stavby `at` metrů nad mořem. */
const slope = (percent: number, at: number) => ({
  ...{ x0: -741_640, y0: -1_044_040, step: 5, cols: 17, rows: 17, fetched: '2026-12-24' },
  elevations: Array.from({ length: 289 }, (_, i) => at + (((i % 17) * 5 - 40) * percent) / 100),
});

interface Row {
  id: string;
  rt: number | null;
  ut?: number | null;
  rtSource: string;
  terrainZ: number | null;
  lines: string[];
}
function scene() {
  const f = fixture();
  f.run('wall.rectangle', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(10_000, 8000) }); // prettier-ignore
  const terrain = (percent: number, at: number) => {
    const old = f.model.site?.terrain?.sources[0]?.id;
    if (old) f.run('terrain.replaceSource', { sourceId: old, grid: slope(percent, at) });
    else f.run('terrain.create', { grid: slope(percent, at), georef: GEOREF });
  };
  const mark = (x: number, y: number, more = {}) =>
    f.run('planLevelDim.create', { storeyId: f.storeyId, point: vec(x, y), marker: 'circle', ...more })[0] as string; // prettier-ignore
  const row = (id: string) => (planLevelDimList.run(f.model, {}) as Row[]).find((d) => d.id === id) as Row;
  const issues = () => modelCheck.run(f.model, {}).filter((i) => i.kind === 'terrainRt');
  const levels = (sectionId: string) =>
    levelDimList.run(f.model, { sectionId }) as { id: string; text: string; z: number; at: number }[];
  return { f, terrain, mark, row, issues, levels };
}

describe('navrh-teren T1b 6: kóta RT z terénu a ručně', () => {
  it('navrh-teren T1b 6: po výměně podkladu se RT z terénu přepíše, ručně zadaná zůstane', () => {
    const { terrain, mark, row } = scene();
    terrain(10, 249.8);
    const live = mark(10_300, -300);
    const hand = mark(-300, -300, { rt: -400, ut: -100 });
    expect(row(live)).toMatchObject({ rt: 830, rtSource: 'terrain', lines: ['RT=+0,830'] });
    expect(row(hand)).toMatchObject({ rt: -400, rtSource: 'manual', lines: ['RT=-0,400', 'UT=-0,100'] });
    terrain(10, 249.5);
    expect(row(live)).toMatchObject({ rt: 530, lines: ['RT=+0,530'] });
    expect(row(hand)).toMatchObject({ rt: -400, terrainZ: -530, lines: ['RT=-0,400', 'UT=-0,100'] });
  });

  it('volba „ručně“ podrží dnešní výšku, „z terénu“ ruční číslo zahodí; kóta jde za rohem stěny', () => {
    const { f, terrain, mark, row } = scene();
    terrain(10, 249.8);
    const id = mark(10_300, -300);
    f.run('planLevelDim.update', { levelDimId: id, rtSource: 'manual' });
    terrain(10, 249.5);
    expect(row(id)).toMatchObject({ rt: 830, rtSource: 'manual' });
    f.run('planLevelDim.update', { levelDimId: id, rtSource: 'terrain' });
    expect(row(id)).toMatchObject({ rt: 530, rtSource: 'terrain' });
    f.run('planLevelDim.move', { levelDimId: id, delta: vec(1000, 0) });
    expect(row(id).rt).toBe(630);
  });

  it('bez terénu se kóta nemění: neznámý RT je „?“ a ručně bez čísla nejde', () => {
    const { f, mark, row } = scene();
    const id = mark(-300, -300);
    expect(row(id)).toMatchObject({ rt: null, lines: ['RT=?', 'UT=?'] });
    const r = f.editor.execute('planLevelDim.update', { levelDimId: id, rtSource: 'manual' });
    expect(r.ok).toBe(false);
  });

  it('navrh-teren 3.9: ruční RT mimo terén o víc než 50 mm hlásí kontrola modelu i s opravou', () => {
    const { f, terrain, mark, row, issues } = scene();
    terrain(0, 249.8);
    mark(-300, -300);
    mark(10_300, -300, { rt: -245 });
    const bad = mark(10_300, 8300, { rt: -260 });
    expect(issues()).toHaveLength(1);
    const [issue] = issues();
    expect(issue).toMatchObject({ levelDimIds: [bad], message: 'Ručně zadaný RT -0,260 se liší od terénu (-0,200)' }); // prettier-ignore
    f.run(issue!.fix!.command, { ...issue!.fix!.params });
    expect(row(bad).rt).toBe(-200);
    expect(issues()).toEqual([]);
  });
});

describe('navrh-teren T1b 5: kóty terénu v řezu a pohledu', () => {
  const south = { kind: 'elevation', start: vec(-9000, -12_000), end: vec(20_000, -12_000), scale: 50 };

  it('navrh-teren T1b 5: čára pohledu má u rohu výšku kóty z půdorysu a praporek stojí 6 mm od rohu', () => {
    const { f, terrain, mark, row, levels } = scene();
    terrain(10, 249.8);
    const ids = [mark(-300, -300), mark(10_300, -300)];
    const [s] = f.run('section.create', south) as [string];
    f.run('levelDim.terrain', { sectionId: s });
    const dims = levels(s);
    expect(dims.map((d) => d.text).sort()).toEqual(['RT=+0,830', 'RT=-0,230']);
    for (const [i, u] of [8700, 19_300].entries()) {
      expect(
        Math.abs((groundZ(f.model, s, u) as number) - (row(ids[i] as string).rt as number)),
      ).toBeLessThan(1);
      expect(dims.some((d) => Math.abs(d.at - (i ? u + 300 : u - 300)) < 1)).toBe(true);
    }
  });

  it('bez kót v půdorysu vloží „Terén u domu“ kótu na čáru po obou stranách, podruhé už nic', () => {
    const { f, terrain, levels } = scene();
    terrain(10, 249.8);
    const [s] = f.run('section.create', { start: vec(-9000, 4000), end: vec(20_000, 4000), scale: 50 }) as [string]; // prettier-ignore
    f.run('levelDim.terrain', { sectionId: s });
    expect(levels(s).map((d) => d.text)).toEqual(['RT=-0,260', 'RT=+0,860']);
    expect(f.editor.execute('levelDim.terrain', { sectionId: s }).ok).toBe(false);
  });

  it('kóta kdekoli na čáře: hodnota jde za posunem praporku i za výměnou podkladu', () => {
    const { f, terrain, levels } = scene();
    terrain(10, 249.8);
    const [s] = f.run('section.create', { start: vec(-9000, 4000), end: vec(20_000, 4000), scale: 50 }) as [string]; // prettier-ignore
    const [id] = f.run('levelDim.create', { sectionId: s, ref: { kind: 'ground' }, at: 2000 }) as [string];
    const z = (x: number) => heightAtLocal(f.model.site!.terrain!, GEOREF, vec(x, 4000)) as number;
    expect(levels(s)[0]).toMatchObject({ z: Math.round(z(-7000)), text: 'RT=-0,900' });
    f.run('levelDim.move', { levelDimId: id, at: 3000 });
    expect(levels(s)[0]).toMatchObject({ z: Math.round(z(-6000)), text: 'RT=-0,800' });
    terrain(0, 250.1);
    expect(levels(s)[0]?.text).toBe('RT=+0,100');
    f.run('levelDim.update', { levelDimId: id, absolute: true });
    expect(levels(s)[0]?.text).toBe('RT=250,100 m n. m.');
  });

  it('skrytá čára terénu se nechytá; smazaný terén vezme kóty na své čáře s sebou a Zpět je vrátí', () => {
    const { f, terrain, levels } = scene();
    const [s] = f.run('section.create', { start: vec(-9000, 4000), end: vec(20_000, 4000), scale: 50 }) as [string]; // prettier-ignore
    const none = f.editor.execute('levelDim.terrain', { sectionId: s });
    expect(none.ok ? '' : none.error.message).toContain('kóta terénu z půdorysu');
    terrain(10, 249.8);
    const caught = () => levelTargets(f.model, s).filter((t) => t.ref.kind === 'ground').length;
    expect(caught()).toBe(1);
    const show = (visible: boolean) => ({ 'terrain.line': { visible }, 'terrain.throughHouse': { visible } });
    f.run('display.setItems', { viewId: s, items: show(false) });
    expect(caught()).toBe(0);
    f.run('display.setItems', { viewId: s, items: show(true) });
    f.run('levelDim.terrain', { sectionId: s });
    expect(levels(s)).toHaveLength(2);
    f.run('terrain.delete', {});
    expect(Object.keys(f.model.levelDims)).toEqual([]);
    f.editor.undo();
    expect(levels(s)).toHaveLength(2);
  });
});
