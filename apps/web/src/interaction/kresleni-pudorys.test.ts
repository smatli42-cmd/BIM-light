// RK7 na obrazovce (docs/standard-rucni-kresleni.md 2.6, 2.8, 2.9; přepínač kresleni-pudorys): akceptační list
// v docs/STAV-kresba-2d.md na přesné míry – klik na číslo, Rozmístit nad výběrem, tah textu na účaří.
import {
  buildSample,
  findSample,
  sequentialIds,
  type DraftItem,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../session/session.ts';
import { at, attachPlan } from '../testing/house-session.ts';
import { tempDimViews } from './temp-layout.ts';
import { editTemp } from './value-edit.ts';

const on = vi.hoisted(() => ({ value: true }));
vi.mock('../flags.ts', async (original) => {
  const real = await original<typeof import('../flags.ts')>();
  return { ...real, flag: (n: string) => (n === 'kresleni-pudorys' ? on.value : real.flag(n)) };
});

const T = 'standard-rucni-kresleni';
const base = buildSample(findSample('kresleni-pudorys')!, sequentialIds());

function scene() {
  const s = new Session(base);
  s.viewport.resize(1600, 900);
  s.viewport.zoomToBox(-1000, -1000, 13000, 6000);
  const { controller } = attachPlan(s);
  const p = (q: Vec2) => {
    const c = s.viewport.toScreen(q);
    return at(c.x, c.y);
  };
  const drag = (a: Vec2, b: Vec2) => {
    controller.move(p(a));
    controller.down(p(a));
    controller.move(p({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
    controller.move(p(b));
    const overlay = s.tool.overlay();
    controller.up(p(b));
    return overlay;
  };
  const click = (q: Vec2) => {
    controller.move(p(q));
    controller.down(p(q));
    controller.up(p(q));
  };
  return { s, click, drag };
}
const drafts = (m: Model) => Object.values(m.drafts).filter((d) => d.owner.kind === 'storey');
const byText = (m: Model, text: string) =>
  drafts(m).find((d) => d.shape.kind === 'text' && d.shape.text === text) as DraftItem;
const views = (s: Session) =>
  Object.fromEntries(tempDimViews(s).map((v) => [v.key.slice(v.key.lastIndexOf('-') + 1), v]));
function rewrite(s: Session, side: string, value: number) {
  editTemp(s, views(s)[side]!);
  s.valueEdit!.commit(String(value));
}

beforeEach(() => {
  on.value = true;
});

describe(`${T} 2.6: dočasné kóty kresby v půdorysu (RK7)`, { timeout: 60_000 }, () => {
  it(`${T} 2.6: klik na čáru ukáže 850, přepis na 1000 ji posune o 150; Zpět ji vrátí`, () => {
    const { s, click } = scene();
    click({ x: 5000, y: 850 });
    const id = s.selection.drafts[0]!;
    expect(views(s).front?.temp.value).toBeCloseTo(850, 6);
    rewrite(s, 'front', 1000);
    expect(s.model.drafts[id]?.shape).toMatchObject({ a: { y: 1000 }, b: { y: 1000 } });
    expect(views(s).front?.temp.value).toBeCloseTo(1000, 6);
    s.undo();
    expect(s.model.drafts[id]?.shape).toMatchObject({ a: { y: 850 } });
  });

  const kinds: [string, (m: Model) => ['draftIds' | 'symbolIds' | 'roofIds', string], string][] = [
    ['text', (m) => ['draftIds', byText(m, 'Kuchyň').id], 'left'],
    ['obdélník', (m) => ['draftIds', drafts(m).find((d) => d.shape.kind === 'polyline')!.id], 'left'],
    ['střecha', (m) => ['roofIds', Object.values(m.elements).find((e) => e.category === 'roof')!.id], 'left'],
  ];
  for (const [name, pick, side] of kinds)
    it(`${T} 2.6: ${name} – 850 přepsaných na 1000`, () => {
      const { s } = scene();
      const [key, id] = pick(base);
      s.selection.only(key, [id]);
      expect(views(s)[side]?.temp.value).toBeCloseTo(850, 3);
      rewrite(s, side, 1000);
      expect(views(s)[side]?.temp.value).toBeCloseTo(1000, 3);
    });

  it(`${T} 2.6: bez přepínače zůstává půdorys jako dnes, víc vybraných kóty nemá`, () => {
    const { s, click } = scene();
    s.selection.only(
      'draftIds',
      drafts(base)
        .slice(0, 2)
        .map((d) => d.id),
    );
    expect(tempDimViews(s)).toEqual([]);
    on.value = false;
    s.selection.clear();
    click({ x: 5000, y: 850 });
    expect(s.selection.drafts).toHaveLength(1);
    expect(tempDimViews(s)).toEqual([]);
  });
});

describe(`${T} 2.8: Rozmístit rovnoměrně z nabídky Pole`, { timeout: 60_000 }, () => {
  it(`${T} 2.8: jedno kliknutí rozmístí pět dlaždic po 600 mm, výběr a Výběr zůstanou`, () => {
    const { s } = scene();
    const tiles = drafts(base).filter(
      (d) => d.shape.kind === 'polyline' && d.shape.path.points[0]!.y === -3000,
    );
    s.selection.only(
      'draftIds',
      tiles.map((d) => d.id),
    );
    s.setTool('distribute');
    const xs = tiles.map((d) => {
      const shape = s.model.drafts[d.id]!.shape;
      return shape.kind === 'polyline' ? shape.path.points[0]!.x : NaN;
    });
    expect(xs.map((x) => Math.round(x * 1000) / 1000)).toEqual([0, 1350, 2700, 4050, 5400]);
    expect(s.tool.id).toBe('select');
    expect(s.selection.drafts).toHaveLength(5);
    expect(s.toasts.at(-1)?.text).toMatch(/mezera 750 mm/);
    s.undo();
    expect(s.model.drafts).toEqual(base.drafts);
  });

  it(`${T} 2.8: dva vybrané prvky – hláška, nic se nezmění`, () => {
    const { s } = scene();
    s.selection.only(
      'draftIds',
      drafts(base)
        .slice(0, 2)
        .map((d) => d.id),
    );
    s.setTool('distribute');
    expect(s.toasts.at(-1)).toMatchObject({ kind: 'bad' });
    expect(s.model).toBe(base);
  });
});

describe(`${T} 2.9: text se chytá účařím`, { timeout: 60_000 }, () => {
  const y = (s: Session, text: string) => (byText(s.model, text).shape as { at: Vec2 }).at.y;

  it(`${T} 2.9: tažený text 2,5 mm se srovná s účařím textu 5 mm a ukáže popisek`, () => {
    const { s, drag } = scene();
    // Za text se drží 300 mm od vložného bodu; účaří textu Kuchyň (5 mm, 1:100) je 250 pod jeho středem.
    const o = drag({ x: 3500, y: 4180 }, { x: 3530, y: 3900 });
    expect(y(s, 'jídelní kout')).toBeCloseTo(4000 - 250 + 125, 6);
    expect(o.snap?.label).toBe('účaří');
    expect(o.guides?.length).toBeGreaterThan(0);
  });

  it(`${T} 2.9: tažený text sedne účařím na čáru; bez přepínače se táhne jako dnes`, () => {
    const { s, drag } = scene();
    drag({ x: 3300, y: 4180 }, { x: 6100, y: 4110 });
    expect(y(s, 'jídelní kout')).toBeCloseTo(4125, 6);
    on.value = false;
    const old = scene();
    old.drag({ x: 3300, y: 4180 }, { x: 6100, y: 4110 });
    expect(y(old.s, 'jídelní kout')).not.toBeCloseTo(4125, 3);
  });

  it(`${T} 2.9: nový text nástrojem Text sedne účařím na čáru`, () => {
    const { s, click } = scene();
    s.setTool('draftText');
    click({ x: 6500, y: 4110 });
    s.valueEdit!.commit('spíž');
    expect(y(s, 'spíž')).toBeCloseTo(4125, 6);
  });
});
