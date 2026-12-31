// Ctrl+Z uprostřed kreslení ubírá body rozkresleného tvaru, projekt nechá být (standard ručního kreslení 2.12).
import { buildSample, findSample, sequentialIds, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Editor2DInput } from '../interaction/editor2d/host.ts';
import type { ToolId } from '../interaction/types.ts';
import { room } from '../interaction/section/scene.ts';
import { toolBench } from '../testing/tool-bench.ts';
import { SheetDrafts } from '../ui/sheet/sheet-drafts.ts';
import { SheetInput } from '../ui/sheet/sheet-input.ts';
import { PaperViewport } from '../ui/sheet/sheet-render.ts';
import { newSymbol } from './editor2d.ts';
import { railingDefaults } from './railing-defaults.ts';
import { levelDimDefaults, sectionDefaults } from './section-defaults.ts';
import { Session } from './session.ts';
import { dropStroke, touchStroke } from './stroke.ts';

const B4 = 'návrhy 12-30 / B4';
const SIX: readonly Vec2[] = [
  { x: 0, y: 0 },
  { x: 2000, y: 0 },
  { x: 2000, y: 1500 },
  { x: 4000, y: 1500 },
  { x: 4000, y: 3000 },
  { x: 6000, y: 3000 },
];

/** Šest bodů nástrojem půdorysu nad projektem s jednou stěnou. */
function six(id: ToolId, setup?: (s: Session) => void) {
  const b = toolBench();
  b.wall({ x: 0, y: 5000 }, { x: 4000, y: 5000 });
  setup?.(b.s);
  b.s.setTool(id);
  for (const p of SIX) b.click(p.x, p.y, { alt: true });
  const points = () => b.s.tool.overlay().markers?.length ?? 0;
  return { ...b, points, back: () => b.key('z', { ctrl: true }) };
}

const TOOLS: [string, ToolId, ((s: Session) => void)?][] = [
  ['řetězová čára', 'draftPolyline'],
  ['šrafa', 'draftHatch'],
  ['deska', 'slab', (s) => void (s.slab.method = 'polygon')],
  ['řez', 'section', (s) => void (sectionDefaults(s).method = 'jogged')],
  ['zábradlí', 'railing', (s) => void (railingDefaults(s).method = 'free')],
  ['volná křivka', 'draftSpline'],
];

describe(`${B4}: Ctrl+Z při kreslení`, () => {
  it.each(TOOLS)(`${B4}: %s – šest bodů, Ctrl+Z nechá pět; sedmé vrátí krok projektu`, (_n, id, setup) => {
    const { s, points, back, walls } = six(id, setup);
    const { model, tool } = s;
    expect(points()).toBe(6);
    for (const left of [5, 4, 3, 2, 1, 0]) {
      back();
      expect(points()).toBe(left);
    }
    expect(s.model).toBe(model);
    expect(s.tool).toBe(tool);
    back();
    expect(walls()).toHaveLength(0);
    expect(s.tool.id).toBe(id);
  });

  it(`${B4}: Ctrl+Y v rozkresleném tvaru nedělá nic a nic neztratí`, () => {
    const { s, points, back, key, wall } = six('draftPolyline');
    wall({ x: 0, y: 7000 }, { x: 100, y: 7000 });
    s.editor.undo();
    const { model } = s;
    back();
    key('y', { ctrl: true });
    expect(points()).toBe(5);
    expect(s.model).toBe(model);
  });

  it(`${B4}: rozepsané číslo Ctrl+Z smaže, bod nechá`, () => {
    const { s, points, back, type } = six('draftPolyline');
    type('250');
    back();
    expect(s.typed.len).toBe('');
    expect(points()).toBe(6);
    back();
    expect(points()).toBe(5);
  });

  it(`${B4}: stěny vracejí poslední úsek, pak první bod, pak krok projektu`, () => {
    const { back, walls, s } = six('wall');
    expect(walls()).toHaveLength(6);
    for (const left of [5, 4, 3, 2, 1, 1]) {
      back();
      expect(walls()).toHaveLength(left);
    }
    expect(s.tool.overlay().ghosts).toBeUndefined();
    back();
    expect(walls()).toHaveLength(0);
  });

  it(`${B4}: hotová kopie se vrátí jako dřív, základní bod ji nezastaví`, () => {
    const { s, click, key, wall, walls } = toolBench();
    s.selection.only('wallIds', [wall({ x: 0, y: 0 }, { x: 4000, y: 0 })]);
    s.setTool('copy');
    click(0, 0);
    click(0, 2000);
    expect(walls()).toHaveLength(2);
    key('z', { ctrl: true });
    expect(walls()).toHaveLength(1);
  });

  it(`${B4}: základový pas – úseky, pak první bod, pak krok projektu`, () => {
    const { s, click, key } = toolBench();
    s.setTool('footing');
    const { model } = s;
    const count = () => Object.keys(s.model.footings).length;
    for (const x of [0, 3000, 6000]) click(x, 0);
    expect(count()).toBe(2);
    for (const left of [1, 0, 0]) {
      expect(s.tool.drawing?.()).toBe(true);
      key('z', { ctrl: true });
      expect(count()).toBe(left);
    }
    expect(s.tool.drawing?.()).toBe(false);
    expect(s.tool.id).toBe('footing');
    expect(Object.keys(s.model.elements)).toEqual(Object.keys(model.elements));
  });

  it(`${B4}: výšková kóta s odkazovou čarou – Ctrl+Z zruší první bod, projekt nechá`, () => {
    const { s, click, key, wall } = toolBench();
    wall({ x: 0, y: 7000 }, { x: 100, y: 7000 });
    levelDimDefaults(s).leader = true;
    s.setTool('levelDim');
    const { model } = s;
    click(1000, 1000);
    expect(s.tool.overlay().markers).toHaveLength(1);
    key('z', { ctrl: true });
    expect(s.tool.overlay().markers).toEqual([]);
    expect(s.model).toBe(model);
    key('z', { ctrl: true });
    expect(s.model).not.toBe(model);
  });

  it(`${B4}: klik do jiného okna, kde se nekreslí, rozkreslenou desku nezahodí`, () => {
    const { s, points } = six('draftPolyline');
    const { model } = s;
    const other = {};
    touchStroke(s, other, () => ({ key: () => false }), null);
    s.undo();
    expect(points()).toBe(5);
    expect(s.model).toBe(model);
    dropStroke(s, other);
    s.undo();
    expect(points()).toBe(4);
  });

  it(`${B4}: zavřené okno (editor razítka) po sobě neviditelné body nenechá`, () => {
    const { s, wall } = toolBench();
    wall({ x: 0, y: 7000 }, { x: 100, y: 7000 });
    const { model } = s;
    const dims = {};
    touchStroke(s, dims, () => ({ drawing: () => true, key: () => true }), null);
    s.undo();
    expect(s.model).toBe(model);
    dropStroke(s, dims);
    s.undo();
    expect(s.model).not.toBe(model);
  });

  it(`${B4}: tlačítko Zpět bere tvar na ploše, kde se kreslí (okno řezu)`, () => {
    const { s, d } = room();
    s.setTool('draftPolyline');
    const { model } = s;
    for (const u of [6500, 7000, 7500]) d.click(u, 4000, { alt: true });
    const points = () => d.overlay().markers?.length ?? 0;
    const before = points();
    s.undo();
    expect(points()).toBe(before - 1);
    expect(s.model).toBe(model);
  });
});

const ctrlZ = { key: 'z', ctrlKey: true } as KeyboardEvent;

describe(`${B4}: výkres a Editor 2D`, () => {
  it(`${B4}: na výkresu Ctrl+Z ubere bod a projekt nechá`, () => {
    const s = new Session(buildSample(findSample('vykresy')!, sequentialIds()));
    const sh = Object.values(s.model.sheets)[0]!;
    const v = new PaperViewport();
    v.zoomToBox(-10, -10, 450, 310);
    const none = () => undefined;
    const input = new SheetInput(s, sh.id, v, none, none);
    const drafts = new SheetDrafts(s, sh.id, v);
    const path = { kind: 'line', start: { x: 0, y: 90000 }, end: { x: 4000, y: 90000 } };
    s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
    s.setTool('draftPolyline');
    const { model } = s;
    for (const p of SIX) drafts.down(v.toScreen({ x: p.x / 50 + 20, y: p.y / 50 + 20 }), 0, false, true);
    expect(drafts.draft.tool!.points).toHaveLength(6);
    for (const left of [5, 4, 3, 2, 1, 0]) {
      input.key(ctrlZ);
      expect(drafts.draft.tool!.points).toHaveLength(left);
    }
    expect(s.model).toBe(model);
    input.key(ctrlZ);
    expect(s.model).not.toBe(model);
  });

  it(`${B4}: v Editoru 2D ubere bod čáry i kóty`, () => {
    const s = new Session();
    const id = newSymbol(s) ?? '';
    const h = new Editor2DInput(s, id);
    h.v.zoomToBox(-100, -100, 7000, 4000);
    s.setTool('draftPolyline');
    const { model } = s;
    for (const p of SIX) h.down(h.v.toScreen(p), 0, false, true);
    expect(h.draft.tool!.points).toHaveLength(6);
    h.key(ctrlZ);
    expect(h.draft.tool!.points).toHaveLength(5);
    expect(s.model).toBe(model);
    s.setTool('select');
    h.mode = 'dim';
    h.down(h.v.toScreen({ x: 0, y: 0 }), 0, false, false);
    expect(h.dims.picks).toHaveLength(1);
    h.key(ctrlZ);
    expect(h.dims.picks).toHaveLength(0);
    expect(s.model).toBe(model);
  });
});
