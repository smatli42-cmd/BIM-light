// Dočasné kóty dalších prvků na obrazovce (STAV-interier, Dočasné kóty dalších prvků; standard-rucni-kresleni 2.6).
// Přepínač docasne-koty-prvky-2.
import {
  buildSample,
  electroSymbolDisc,
  findSample,
  sequentialIds,
  type Id,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { railingDefaults } from '../session/railing-defaults.ts';
import { Session } from '../session/session.ts';
import { attachPlan, at } from '../testing/house-session.ts';
import { hitAt } from './hits.ts';
import { tempDimViews, type TempDimView } from './temp-layout.ts';
import { editTemp } from './value-edit.ts';

let on = true;
vi.mock('../flags.ts', async (original) => {
  const m = await original<typeof import('../flags.ts')>();
  return { ...m, flag: (n: string) => (n === 'docasne-koty-prvky-2' ? on : m.flag(n)) };
});

const T = 'STAV-interier / dočasné kóty dalších prvků na obrazovce';
const SLOW = { timeout: 60_000 };
const base = buildSample(findSample('docasne-koty-prvky-2')!, sequentialIds());

function scene() {
  const s = new Session(base);
  s.viewport.resize(1600, 700);
  s.viewport.zoomToBox(-1000, -1500, 35000, 9500);
  const { controller } = attachPlan(s);
  const p = (q: Vec2) => {
    const c = s.viewport.toScreen(q);
    return at(c.x, c.y);
  };
  const click = (q: Vec2) => {
    controller.move(p(q));
    controller.down(p(q));
    controller.up(p(q));
  };
  return { s, controller, p, click };
}
const drain = (m: Model) => Object.values(m.drains).find((d) => d.point.x === 2000)!;
const electro = (m: Model, kind: 'wall' | 'free') =>
  Object.values(m.electroElements).find((e) => e.host.kind === kind)!;
const window = (m: Model) => Object.values(m.slabOpenings).find((o) => o.roofPlace)!;
const dormerPart = (m: Model) => Object.values(m.slabOpenings).find((o) => o.generator)!;
const railing = (m: Model) => Object.values(m.railings)[0]!;
const byKey = (views: TempDimView[]) => Object.fromEntries(views.map((v) => [v.key.split('-').pop(), v]));
const middle = (v: TempDimView) => ({
  x: v.textRect.x + v.textRect.w / 2,
  y: v.textRect.y + v.textRect.h / 2,
});

function rewrite(s: Session, side: string, value: number) {
  editTemp(s, byKey(tempDimViews(s))[side]!);
  s.valueEdit!.commit(String(value));
  return byKey(tempDimViews(s))[side]?.temp.value;
}

beforeEach(() => void (on = true));
afterEach(() => void (on = true));

describe(T, SLOW, () => {
  it(`${T} 1: vpusť – klik na značku ji vybere, tah ji posune, přepis čísla taky, jeden krok Zpět`, () => {
    const { s, controller, p, click } = scene();
    const d = drain(base);
    click(d.point);
    expect(s.selection.of('drainIds')).toEqual([d.id]);
    const v = byKey(tempDimViews(s));
    expect(Object.keys(v).sort()).toEqual(['back', 'front', 'left', 'right']);
    expect(hitAt(s, middle(v.left!))).toMatchObject({ kind: 'temp-text', temp: { key: v.left!.key } });
    expect(rewrite(s, 'left', 1500)).toBeCloseTo(1500, 3);
    expect(s.model.drains[d.id]!.point).toMatchObject({ x: 1500, y: 3000 });
    s.editor.undo();
    expect(s.model.drains[d.id]!.point.x).toBe(2000);
    controller.move(p(d.point));
    controller.down(p(d.point));
    controller.move(p({ x: 2300, y: 3000 }));
    controller.move(p({ x: 2600, y: 3000 }));
    const preview = s.tool.overlay().previewModel;
    expect(byKey(tempDimViews(s, preview!)).left!.temp.value).toBeGreaterThan(2400);
    controller.up(p({ x: 2600, y: 3000 }));
    expect(s.model.drains[d.id]!.point.x).toBeGreaterThan(2400);
  });

  const kinds: [string, (m: Model) => { id: Id }, 'electroIds' | 'slabOpeningIds' | 'railingIds', string][] =
    [
      ['2: svítidlo', (m) => electro(m, 'free'), 'electroIds', 'left'],
      ['3: zásuvka', (m) => electro(m, 'wall'), 'electroIds', 'left'],
      ['4: střešní okno', window, 'slabOpeningIds', 'front'],
      ['5: vikýř', dormerPart, 'slabOpeningIds', 'right'],
      ['6: volné zábradlí', railing, 'railingIds', 'right'],
    ];
  for (const [name, pick, key, side] of kinds)
    it(`${T} ${name} – přepis čísla ho posune a kóta ukáže novou hodnotu`, () => {
      const { s } = scene();
      const { id } = pick(base);
      s.selection.only(key, [id]);
      const before = byKey(tempDimViews(s))[side]!.temp.value;
      expect(rewrite(s, side, Math.round(before) + 150)).toBeCloseTo(Math.round(before) + 150, 2);
      s.editor.undo();
      expect(byKey(tempDimViews(s))[side]!.temp.value).toBeCloseTo(before, 3);
    });

  it(`${T} 7: kóty jsou vidět při tažení svítidla, zásuvky, okna, vikýře i zábradlí`, () => {
    const { s } = scene();
    for (const [name, pick, key, side] of kinds) {
      const { id } = pick(base);
      s.selection.only(key, [id]);
      const before = byKey(tempDimViews(s))[side]!.temp.value;
      const vector = { x: 120, y: /okno|zábradlí/.test(name) ? 120 : 0, z: 0 };
      const dormer = Object.values(base.dormers)[0]!;
      // Vikýř se táhne úchopem ve středu čela (dormer.update).
      const preview = name.includes('vikýř')
        ? s.editor.preview('dormer.update', { dormerId: dormer.id, along: dormer.along + 120 })
        : s.editor.preview('selection.move', { [key]: [id], vector });
      expect(preview, name).not.toBeNull();
      expect(Math.abs(byKey(tempDimViews(s, preview!))[side]!.temp.value - before), name).toBeGreaterThan(50);
    }
  });

  it(`${T} 7: zamčená vrstva kótu nemá`, () => {
    const { s } = scene();
    const states = Object.fromEntries(
      Object.keys(s.model.display.layers).map((id) => [id, { locked: true }]),
    );
    s.run('view.setLayerStates', { viewId: s.viewId, states });
    s.selection.only('drainIds', [drain(base).id]);
    expect(tempDimViews(s)).toEqual([]);
    for (const [name, pick, key] of kinds) {
      s.selection.only(key, [pick(base).id]);
      expect(tempDimViews(s), name).toEqual([]);
    }
  });

  it(`${T} 3: číslo zásuvky neleží na její značce`, () => {
    const { s } = scene();
    s.viewport.zoomToBox(11000, -1000, 15000, 2000);
    const el = electro(base, 'wall');
    s.selection.only('electroIds', [el.id]);
    const disc = electroSymbolDisc(s.model, el, s.view.scale)!;
    const c = s.viewport.toScreen(disc.center);
    for (const v of tempDimViews(s)) {
      const r = v.textRect;
      expect(c.x > r.x && c.x < r.x + r.w && c.y > r.y && c.y < r.y + r.h, v.key).toBe(false);
    }
  });

  it(`${T} 7: víc vybraných ani skrytá vrstva kótu nemají, 0 od osy se nepřijme`, () => {
    const { s } = scene();
    const ids = Object.keys(s.model.drains);
    s.selection.only('drainIds', ids);
    expect(tempDimViews(s)).toEqual([]);
    s.selection.only('drainIds', [ids[0]!]);
    const { x } = s.model.drains[ids[0]!]!.point;
    editTemp(s, byKey(tempDimViews(s)).left!);
    s.valueEdit!.commit('0');
    expect(s.model.drains[ids[0]!]!.point.x).toBe(x);
    s.run('view.hideElements', { viewId: s.viewId, elementIds: [s.model.drains[ids[0]!]!.hostId] });
    s.selection.only('drainIds', [ids[0]!]);
    expect(tempDimViews(s)).toEqual([]);
  });

  it(`${T} 7: kóty jsou vidět u náhledu nástrojů Vpusť, Elektro, Střešní okno, Vikýř a Zábradlí`, () => {
    const { s, controller, p } = scene();
    const ghost = () => (s.tool.overlay().tempDims ?? []).map((v) => v.key);
    s.setTool('drain');
    controller.move(p({ x: 4000, y: 2000 }));
    expect(ghost()).toContain('fd-new-left');
    s.setTool('electro');
    controller.move(p({ x: 13000, y: 200 }));
    expect(ghost().length).toBeGreaterThan(0);
    s.setTool('roofWindow');
    controller.move(p({ x: 28500, y: 1500 }));
    expect(ghost()).toContain('fd-new-front');
    s.setTool('dormer');
    controller.move(p({ x: 26000, y: 6500 }));
    expect(ghost()).toEqual(expect.arrayContaining(['fd-new-left', 'fd-new-right']));
    railingDefaults(s).method = 'free';
    s.setTool('railing');
    controller.down(p({ x: 12000, y: 1500 }));
    controller.move(p({ x: 14000, y: 1500 }));
    expect(ghost().length).toBeGreaterThan(0);
  });

  it(`${T} 7: bez přepínače vpusť vybrat nejde a střešní okno má obecné kóty obrysu`, () => {
    on = false;
    const { s, click } = scene();
    click(drain(base).point);
    expect(s.selection.of('drainIds')).toEqual([]);
    s.selection.only('slabOpeningIds', [window(base).id]);
    expect(tempDimViews(s).every((v) => v.key.startsWith('ol-'))).toBe(true);
    s.selection.only('electroIds', [electro(base, 'free').id]);
    expect(tempDimViews(s)).toEqual([]);
    s.setTool('drain');
    expect(s.tool.overlay()).toEqual({});
  });
});
