// Dočasné kóty trámu, sloupku a schodiště na obrazovce (STAV-interier, Dočasné kóty trámu, sloupku a schodiště;
// standard-rucni-kresleni 2.6). Přepínač docasne-koty-prvky.
import { buildSample, findSample, sequentialIds, type Beam, type Id } from '@bim-light/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { beamDefaults } from '../session/beam-defaults.ts';
import { beamPlaceDefaults } from '../session/beam-place-defaults.ts';
import { Session } from '../session/session.ts';
import { stairDefaults } from '../session/stair-defaults.ts';
import { attachPlan, at } from '../testing/house-session.ts';
import { hitAt } from './hits.ts';
import { tempDimViews, type TempDimView } from './temp-layout.ts';
import { editTemp } from './value-edit.ts';

let on = true;
vi.mock('../flags.ts', async (original) => {
  const m = await original<typeof import('../flags.ts')>();
  return { ...m, flag: (n: string) => (n === 'docasne-koty-prvky' ? on : m.flag(n)) };
});

const T = 'STAV-interier / dočasné kóty trámu, sloupku a schodiště na obrazovce';
const SLOW = { timeout: 60_000 };
const base = buildSample(findSample('docasne-koty-prvky')!, sequentialIds());

function scene() {
  const s = new Session(base);
  const beams = Object.values(base.elements).filter((e): e is Beam => e.category === 'beam');
  const rafter = (x: number) =>
    beams.find((b) => b.role === 'rafter' && b.start.x === x && b.start.y < 0)!.id;
  const post = (x: number, y: number) =>
    beams.find((b) => b.role === 'post' && b.start.x === x && b.start.y === y)!.id;
  const get = (id: Id) => s.model.elements[id] as Beam;
  return { s, rafter, post, get, stair: Object.keys(base.stairs)[0]! };
}
const byKey = (views: TempDimView[]) => Object.fromEntries(views.map((v) => [v.key.split('-').pop(), v]));
const middle = (v: TempDimView) => ({
  x: v.textRect.x + v.textRect.w / 2,
  y: v.textRect.y + v.textRect.h / 2,
});

beforeEach(() => void (on = true));
afterEach(() => void vi.restoreAllMocks());

describe(T, SLOW, () => {
  it(`${T} 1: krokev – klik na číslo ji posune, 0 se nepřijme, jeden krok Zpět`, () => {
    const { s, rafter, get } = scene();
    const id = rafter(4500);
    s.selection.only('beamIds', [id]);
    const v = byKey(tempDimViews(s));
    expect(Object.keys(v).sort()).toEqual(['left', 'right']);
    expect(v.left!.temp.value).toBeCloseTo(1000, 3);
    expect(hitAt(s, middle(v.left!))).toMatchObject({ kind: 'temp-text', temp: { key: v.left!.key } });
    editTemp(s, v.left!);
    s.valueEdit!.commit('900');
    expect(get(id).start.x).toBeCloseTo(4400, 3);
    s.editor.undo();
    expect(get(id).start.x).toBe(4500);
    editTemp(s, byKey(tempDimViews(s)).left!);
    s.valueEdit!.commit('0');
    expect(get(id).start.x).toBe(4500);
  });

  it(`${T} 5: schodiště – kóty na strany a 0 přirazí ke stěně`, () => {
    const { s, stair } = scene();
    s.selection.only('stairIds', [stair]);
    const v = byKey(tempDimViews(s));
    expect(Object.keys(v).sort()).toEqual(['back', 'front', 'left', 'right']);
    editTemp(s, v.left!);
    s.valueEdit!.commit('0');
    expect(byKey(tempDimViews(s)).left).toBeUndefined();
  });

  it(`${T} 6: víc vybraných, jiné podlaží, zamčená vrstva ani vypnutý přepínač kótu nemají`, () => {
    const { s, rafter, stair } = scene();
    s.selection.only('beamIds', [rafter(4500), rafter(5500)]);
    expect(tempDimViews(s)).toEqual([]);
    s.selection.only('stairIds', [stair]);
    on = false;
    expect(tempDimViews(s)).toEqual([]);
    on = true;
    expect(tempDimViews(s)).toHaveLength(4);
    const states = Object.fromEntries(
      Object.keys(s.model.display.layers).map((id) => [id, { locked: true }]),
    );
    s.run('view.setLayerStates', { viewId: s.viewId, states });
    s.selection.only('stairIds', [stair]);
    expect(tempDimViews(s)).toEqual([]);
    s.editor.undo();
    s.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const upper = Object.keys(s.model.storeys).find((id) => id !== s.storeyId)!;
    const view = Object.values(s.model.views).find((x) => x.storeyId === upper)!;
    s.setView(view.id);
    s.selection.only('stairIds', [stair]);
    expect(tempDimViews(s)).toEqual([]);
  });

  it(`${T} 7: kóty jsou vidět při tažení i u náhledu trámu, sloupku a schodiště`, () => {
    const { s, rafter } = scene();
    s.viewport.resize(1400, 700);
    s.viewport.zoomToBox(-500, -500, 20500, 7500);
    const { controller } = attachPlan(s);
    const p = (x: number, y: number) => {
      const q = s.viewport.toScreen({ x, y });
      return at(q.x, q.y);
    };
    s.selection.only('beamIds', [rafter(4500)]);
    controller.move(p(4500, 3000));
    controller.down(p(4500, 3000));
    controller.move(p(4600, 3000));
    controller.move(p(4700, 3000));
    const preview = s.tool.overlay().previewModel;
    expect(preview).toBeTruthy();
    expect(byKey(tempDimViews(s, preview!)).left!.temp.value).toBeGreaterThan(1100);
    controller.up(p(4700, 3000));
    const ghost = () => (s.tool.overlay().tempDims ?? []).map((v) => v.key);
    beamDefaults(s).role = 'rafter';
    beamPlaceDefaults(s).method = 'line';
    s.setTool('beam');
    controller.down(p(4950, 300));
    controller.move(p(4950, 1700));
    expect(ghost()).toContain('fd-new-left');
    beamDefaults(s).role = 'post';
    beamPlaceDefaults(s).method = 'post';
    s.setTool('beam');
    controller.move(p(3300, 3600));
    expect(ghost()).toHaveLength(4);
    stairDefaults(s).method = 'preset';
    s.setTool('stair');
    controller.down(p(15500, 500));
    controller.move(p(15500, 1500));
    expect(ghost()).toContain('fd-new-left');
  });

  it(`${T}: vypnutý přepínač – nástroj Sloupek při pohybu myši nepočítá náhled`, () => {
    const { s } = scene();
    on = false;
    beamDefaults(s).role = 'post';
    beamPlaceDefaults(s).method = 'post';
    s.setTool('beam');
    const preview = vi.spyOn(s.editor, 'preview');
    const { controller } = attachPlan(s);
    controller.move(at(300, 300));
    expect(s.tool.overlay().tempDims).toEqual([]);
    expect(preview).not.toHaveBeenCalled();
  });
});
