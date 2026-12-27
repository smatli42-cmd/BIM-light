// Hladiny s vlastnostmi čáry (ED2b, docs/STAV-editor-2d.md, akceptační list ED2b): kresba „Dle hladiny“ bere
// tloušťku, barvu a typ z hladiny (skupiny anotací), vlastní hodnota má přednost, bez vlastností hladiny dá vše
// styl; funkce grafiky řekne „hladina X“. Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { sheetLook } from '../sheet/look.ts';
import { paperEffect } from '../sheet/paper-drafts.ts';
import { draftFacts, draftGraphics } from './draw.ts';
import type { DraftItem } from './types.ts';

const T = 'STAV-editor-2d / ED2b';
const line = { kind: 'line', a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } };
const BY_LAYER = { pen: null, color: null, lineType: null };

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const m = () => h.editor.model;
  const view = () => h.editor.model.views[h.viewId]!;
  const storeyId = view().storeyId;
  const draft = (id: string) => m().drafts[id] as DraftItem;
  return { h, run, m, view, storeyId, draft };
}

describe(`${T}: hladiny s vlastnostmi čáry`, () => {
  it(`${T} 1: hladina 0,5 mm červená čárkovaná → kresba Dle hladiny ji převezme v půdorysu i na papíře`, () => {
    const s = setup();
    const [layer] = s.run('annotationLayer.create', { name: 'Bourání' }) as [string];
    s.run('annotationLayer.setLine', { layerId: layer, pen: 5, color: '#d32f2f', lineType: 'dashed' });
    const [id] = s.run('draft.create', {
      storeyId: s.storeyId,
      shape: line,
      ...BY_LAYER,
      annotationLayerId: layer,
    }) as [string];
    const g = draftGraphics(s.m(), s.view(), s.draft(id));
    expect([g.projectionPen, g.lineColor, g.lineType]).toEqual([5, '#d32f2f', 'dashed']);
    const why = resolveGraphics(s.m().display, s.view(), draftFacts(s.m(), s.draft(id))).why;
    expect(why.projectionPen?.source).toBe('hladina Bourání');
    const paper = { ...s.draft(id), owner: { kind: 'block' as const, blockId: 'x' } };
    const p = paperEffect(s.m(), paper, sheetLook(s.m().display));
    expect([p.projectionPen, p.lineColor, p.lineType]).toEqual([5, '#d32f2f', 'dashed']);
  });

  it('fronta ED2b-3, 38-2: barva hladiny, čáry i šrafy jen #rrggbb; null zůstává Dle hladiny', () => {
    const s = setup();
    const [layer] = s.run('annotationLayer.create', { name: 'Zkouška' }) as [string];
    const [id] = s.run('draft.create', { storeyId: s.storeyId, shape: line, color: null }) as [string];
    const fails = (name: string, p: unknown) => !s.h.editor.execute(name, p).ok;
    for (const color of ['červená', '#fff', 'red', '#12345g']) {
      expect(fails('annotationLayer.setLine', { layerId: layer, color }), color).toBe(true);
      expect(fails('annotationLayer.create', { name: color, color }), color).toBe(true);
      expect(fails('draft.create', { storeyId: s.storeyId, shape: line, color }), color).toBe(true);
      expect(fails('draft.update', { draftIds: [id], color }), color).toBe(true);
    }
    s.run('draft.update', { draftIds: [id], color: '#12AB9f' });
    expect(s.draft(id).color).toBe('#12AB9f');
  });

  it(`${T} 1: vlastní tloušťka má přednost před hladinou, barva a typ zůstanou z hladiny`, () => {
    const s = setup();
    const [layer] = s.run('annotationLayer.create', {
      name: 'Osy',
      pen: 5,
      color: '#1565c0',
      lineType: 'dash-dot',
    }) as [string];
    const [id] = s.run('draft.create', {
      storeyId: s.storeyId,
      shape: line,
      ...BY_LAYER,
      pen: 2,
      annotationLayerId: layer,
    }) as [string];
    const r = resolveGraphics(s.m().display, s.view(), draftFacts(s.m(), s.draft(id)));
    expect([r.effect.projectionPen, r.effect.lineColor, r.effect.lineType]).toEqual([
      2,
      '#1565c0',
      'dash-dot',
    ]);
    expect(r.why.projectionPen?.source).toBe('vlastnost čáry');
    expect(r.why.lineType?.source).toBe('hladina Osy');
  });

  it(`${T} 2: hladina bez vlastností → Dle hladiny vypadá jako dřív Podle stylu (kategorie Kresba 2D)`, () => {
    const s = setup();
    const [layer] = s.run('annotationLayer.create', { name: 'Prázdná' }) as [string];
    const [id] = s.run('draft.create', {
      storeyId: s.storeyId,
      shape: line,
      ...BY_LAYER,
      annotationLayerId: layer,
    }) as [string];
    const cat = s.m().display.categoryGraphics['drawing-2d'];
    const g = draftGraphics(s.m(), s.view(), s.draft(id));
    expect(g.projectionPen).toBe(cat?.projectionPen ?? s.m().display.baseGraphics.projectionPen);
    expect(s.m().display.layers[layer]?.line).toBeUndefined();
  });

  it(`${T} 2: null ve setLine vrátí pole hladiny na „podle stylu“, ostatní zůstanou`, () => {
    const s = setup();
    const [layer] = s.run('annotationLayer.create', { name: 'A', pen: 3, color: '#000000' }) as [string];
    s.run('annotationLayer.setLine', { layerId: layer, pen: null });
    expect(s.m().display.layers[layer]?.line).toEqual({ color: '#000000' });
  });

  it(`${T} 4: změna hladiny vybrané kresby a návrat na Dle hladiny (draft.update)`, () => {
    const s = setup();
    const [layer] = s.run('annotationLayer.create', { name: 'Osy', lineType: 'dash-dot' }) as [string];
    const [id] = s.run('draft.create', { storeyId: s.storeyId, shape: line, lineType: 'dotted' }) as [string];
    s.run('draft.update', { draftIds: [id], annotationLayerId: layer, lineType: null });
    expect(s.draft(id).annotationLayerId).toBe(layer);
    expect(draftGraphics(s.m(), s.view(), s.draft(id)).lineType).toBe('dash-dot');
  });

  it(`${T}: název hladiny je jedinečný, jen skupina anotací, pero musí být v tabulce per`, () => {
    const s = setup();
    s.run('annotationLayer.create', { name: 'Osy' });
    expect(s.h.editor.execute('annotationLayer.create', { name: 'Osy' }).ok).toBe(false);
    expect(s.h.editor.execute('annotationLayer.create', { name: 'X', pen: 99 }).ok).toBe(false);
    const cat = Object.values(s.m().display.layers).find((l) => l.kind === 'category')!;
    expect(s.h.editor.execute('annotationLayer.rename', { layerId: cat.id, name: 'Y' }).ok).toBe(false);
    const r = s.h.editor.query('annotationLayer.list', {});
    const list = (r.ok ? r.data : null) as { layers: { name: string }[] };
    expect(list.layers.map((l) => l.name)).toContain('Osy');
  });

  it(`${T} 1, kontrola rozdílu: pravidlo pohledu „vše šedě“ přepíše i barvu z hladiny a řekne proč`, () => {
    const s = setup();
    const [layer] = s.run('annotationLayer.create', { name: 'Osy', color: '#1565c0' }) as [string];
    const [id] = s.run('draft.create', {
      storeyId: s.storeyId,
      shape: line,
      ...BY_LAYER,
      annotationLayerId: layer,
    }) as [string];
    const rule = { id: 'r-sede', name: 'Vše šedě', conditions: [], effect: { lineColor: '#808080' } };
    const m0 = s.m();
    s.h.editor.load({ ...m0, display: { ...m0.display, rules: { ...m0.display.rules, [rule.id]: rule } } });
    s.run('view.setRules', { viewId: s.view().id, ruleIds: [rule.id] });
    const r = resolveGraphics(s.m().display, s.view(), draftFacts(s.m(), s.draft(id)));
    expect(r.effect.lineColor).toBe('#808080');
    expect(r.why.lineColor?.source).toContain('Vše šedě');
  });
});
