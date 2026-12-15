// Bloky Editoru 2D (ED2, docs/STAV-editor-2d.md, akceptační list): blok, bod vložení, kóta k bodu vložení
// (řídicí), Vytvořit blok z výběru, tloušťka a barva u čáry (Podle stylu = pen null) a co s nimi udělá styl.
// Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { draftGraphics } from '../drafting/draw.ts';
import type { DraftItem, DraftShape } from '../drafting/types.ts';
import { detachedShape } from '../commands/block/shared.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { draftFacts } from '../drafting/draw.ts';
import { blockDimValue } from '../sheet/block-dims.ts';
import { paperDrafts, paperEffect } from '../sheet/paper-drafts.ts';
import { sheetLook } from '../sheet/look.ts';

const T = 'navrh-editor-2d-2 / ED2';

const rect = (x0: number, y0: number, x1: number, y1: number) => ({
  kind: 'polyline',
  path: {
    points: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
    bulges: [0, 0, 0, 0],
    closed: true,
  },
});

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const m = () => h.editor.model;
  const view = h.editor.model.views[h.viewId]!;
  return { ...h, run, m, view };
}

describe('bloky Editoru 2D', () => {
  it(`${T} 1: nový symbol je prázdný blok s bodem vložení 0, 0; kresba v něm má vlastníka blok`, () => {
    const s = setup();
    const [id] = s.run('block.create', { name: 'Šipka severu' }) as [string];
    expect(s.m().blocks[id]).toMatchObject({ name: 'Šipka severu', purpose: 'symbol', units: 'paper' });
    expect(s.m().blocks[id]?.base).toEqual({ x: 0, y: 0 });
    const [d] = s.run('draft.create', { blockId: id, shape: rect(-5, -5, 5, 5) }) as [string];
    expect(s.m().drafts[d]?.owner).toEqual({ kind: 'block', blockId: id });
    expect(checkIntegrity(s.m(), { errorsOnly: true })).toEqual([]);
  });

  it(`${T} 2: kóta od bodu vložení k rohu obrysu 120, přepis na 150 posune roh (bod vložení stojí)`, () => {
    const s = setup();
    const [id] = s.run('block.create', { units: 'model' }) as [string];
    const [r] = s.run('draft.create', { blockId: id, shape: rect(40, 0, 120, 60) }) as [string];
    s.run('block.setBase', { blockId: id, point: { x: 0, y: 0 } });
    const [dim] = s.run('block.addDim', {
      blockId: id,
      orientation: 'horizontal',
      a: { kind: 'base' },
      b: { kind: 'draft', draftId: r, vertex: 1 },
      offset: -20,
    }) as [string];
    const b = () => s.m().blocks[id]!;
    expect(blockDimValue(s.m(), b(), b().dims![dim]!)).toBe(120);
    s.run('block.setDimValue', { blockId: id, dimId: dim, value: 150 });
    expect(blockDimValue(s.m(), b(), b().dims![dim]!)).toBe(150);
    expect(b().base).toEqual({ x: 0, y: 0 });
    const sh = s.m().drafts[r]!.shape;
    expect(sh.kind === 'polyline' && sh.path.points.map((p) => p.x)).toEqual([40, 150, 150, 40]);
  });

  it(`${T} 2: bod vložení se přesune příkazem; kóta k němu se přepočítá`, () => {
    const s = setup();
    const [id] = s.run('block.create', {}) as [string];
    const [l] = s.run('draft.create', {
      blockId: id,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 80, y: 0 } },
    }) as [string];
    const [dim] = s.run('block.addDim', {
      blockId: id,
      orientation: 'horizontal',
      a: { kind: 'base' },
      b: { kind: 'draft', draftId: l, vertex: 1 },
      offset: 5,
    }) as [string];
    s.run('block.setBase', { blockId: id, point: { x: 30, y: 0 } });
    const b = s.m().blocks[id]!;
    expect(blockDimValue(s.m(), b, b.dims![dim]!)).toBe(50);
  });

  it(`${T} 4: Vytvořit blok z výběru – kresba v půdorysu zůstane, v bloku je posunutá k bodu vložení`, () => {
    const s = setup();
    const storeyId = s.view.storeyId;
    const [a] = s.run('draft.create', { storeyId, shape: rect(1000, 1000, 1600, 1400) }) as [string];
    const [c] = s.run('draft.create', {
      storeyId,
      shape: { kind: 'circle', center: { x: 1300, y: 1200 }, radius: 100 },
    }) as [string];
    const [id] = s.run('block.fromSelection', { draftIds: [a, c], base: { x: 1000, y: 1000 } }) as [string];
    expect(s.m().drafts[a]?.owner.kind).toBe('storey');
    const items = paperDrafts(s.m(), 'block', id);
    expect(items).toHaveLength(2);
    const circle = items.find((d) => d.shape.kind === 'circle')!.shape;
    expect(circle.kind === 'circle' && circle.center).toEqual({ x: 300, y: 200 });
    expect(s.m().blocks[id]).toMatchObject({ name: 'Symbol', units: 'model', base: { x: 0, y: 0 } });
  });

  it(`${T}: smazání bloku smaže jeho kresbu; duplikát má vlastní kresbu i kóty`, () => {
    const s = setup();
    const [id] = s.run('block.create', {}) as [string];
    const [l] = s.run('draft.create', {
      blockId: id,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 10, y: 0 } },
    }) as [string];
    s.run('block.addDim', {
      blockId: id,
      orientation: 'horizontal',
      a: { kind: 'base' },
      b: { kind: 'draft', draftId: l, vertex: 1 },
      offset: 3,
    });
    const [copy] = s.run('block.duplicate', { blockId: id }) as [string];
    expect(s.m().blocks[copy]?.name).toBe('Symbol – kopie');
    expect(paperDrafts(s.m(), 'block', copy)).toHaveLength(1);
    expect(Object.keys(s.m().blocks[copy]?.dims ?? {})).toHaveLength(1);
    s.run('block.delete', { blockId: id });
    expect(s.m().drafts[l]).toBeUndefined();
    expect(paperDrafts(s.m(), 'block', copy)).toHaveLength(1);
  });
});

describe('tloušťka a barva u čáry (návrh -2, 4.5)', () => {
  const line = { kind: 'line', a: { x: 0, y: 0 }, b: { x: 2000, y: 0 } };

  it(`${T} 6: čára 0,5 mm (pero 5) červená → grafika ji kreslí tak; „proč“ = vlastnost čáry`, () => {
    const s = setup();
    const [id] = s.run('draft.create', {
      storeyId: s.view.storeyId,
      shape: line,
      pen: 5,
      color: '#ff0000',
    }) as [string];
    const d = s.m().drafts[id] as DraftItem;
    const g = draftGraphics(s.m(), s.view, d);
    expect(g.projectionPen).toBe(5);
    expect(g.lineColor).toBe('#ff0000');
    const why = resolveGraphics(s.m().display, s.view, draftFacts(s.m(), d)).why;
    expect(why.projectionPen?.source).toBe('vlastnost čáry');
  });

  it(`${T} 6: pravidlo stylu „vše šedě“ čáru přebarví a funkce grafiky řekne proč`, () => {
    const s = setup();
    const [id] = s.run('draft.create', {
      storeyId: s.view.storeyId,
      shape: line,
      pen: 5,
      color: '#ff0000',
    }) as [string];
    const rule = { id: 'r-sede', name: 'Vše šedě', conditions: [], effect: { lineColor: '#808080' } };
    const m0 = s.m();
    s.editor.load({ ...m0, display: { ...m0.display, rules: { ...m0.display.rules, [rule.id]: rule } } });
    s.run('view.setRules', { viewId: s.view.id, ruleIds: [rule.id] });
    const view = s.m().views[s.view.id]!;
    const d = s.m().drafts[id] as DraftItem;
    const r = resolveGraphics(s.m().display, view, draftFacts(s.m(), d));
    expect(r.effect.lineColor).toBe('#808080');
    expect(r.effect.projectionPen).toBe(5);
    expect(r.why.lineColor?.source).toContain('Vše šedě');
  });

  it(`${T} 6: Podle stylu (pen null) vrátí dnešní chování – tloušťka z kategorie Kresba 2D`, () => {
    const s = setup();
    const [id] = s.run('draft.create', { storeyId: s.view.storeyId, shape: line, pen: 5 }) as [string];
    s.run('draft.update', { draftIds: [id], pen: null, color: null });
    const d = s.m().drafts[id] as DraftItem;
    expect(d.pen).toBeNull();
    const cat = s.m().display.categoryGraphics['drawing-2d']?.projectionPen;
    expect(draftGraphics(s.m(), s.view, d).projectionPen).toBe(cat);
    // Na papíře (výkres, razítko, blok) bez stylu: výchozí grafika projektu.
    const paper = { ...d, owner: { kind: 'block' as const, blockId: 'x' } };
    const look = sheetLook(s.m().display);
    expect(paperEffect(s.m(), paper, look).projectionPen).toBe(s.m().display.baseGraphics.projectionPen);
  });

  it(`${T}: role čáry je volitelná; null ji odebere`, () => {
    const s = setup();
    const [b] = s.run('block.create', {}) as [string];
    const [id] = s.run('draft.create', { blockId: b, shape: line, role: 'aux' }) as [string];
    expect(s.m().drafts[id]?.role).toBe('aux');
    s.run('draft.update', { draftIds: [id], role: null });
    expect(s.m().drafts[id]?.role).toBeUndefined();
  });

  it(`${T} kontrola rozdílu: Kopírovat vlastnosti přenese i roli čáry v bloku`, () => {
    const s = setup();
    const [b] = s.run('block.create', {}) as [string];
    const [a] = s.run('draft.create', { blockId: b, shape: line, role: 'hidden' }) as [string];
    const [c] = s.run('draft.create', { blockId: b, shape: line, role: 'aux' }) as [string];
    const [n] = s.run('draft.create', { blockId: b, shape: line }) as [string];
    s.run('draft.matchProps', { from: a, ids: [c] });
    expect(s.m().drafts[c]?.role).toBe('hidden');
    s.run('draft.matchProps', { from: n, ids: [c] });
    expect(s.m().drafts[c]?.role).toBeUndefined();
  });
});

describe(`${T} kontrola rozdílu: symbol nezávisí na modelu`, () => {
  it(`${T}: popiska nábytku ztratí v bloku živou vazbu, text zůstane`, () => {
    const shape = {
      kind: 'label' as const,
      tip: { x: 0, y: 0 },
      elbow: { x: 5, y: 5 },
      text: 'Skříň S1',
      height: 2.5,
      link: { itemId: 'kus-1', fields: ['mark'] },
    } as unknown as DraftShape;
    const out = detachedShape(shape);
    expect(out).not.toHaveProperty('link');
    expect(out).toMatchObject({ kind: 'label', text: 'Skříň S1' });
  });
});
