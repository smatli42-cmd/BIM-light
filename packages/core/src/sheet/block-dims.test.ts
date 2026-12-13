// Kóty v editoru razítka (pokyn uživatele 2026-12-13; Revit – kóty v rodině rohového razítka): kóta se váže
// k čarám, obdélníkům a okrajům razítka, ukazuje skutečný rozměr v mm papíru, změna čísla posune nebo protáhne
// navázanou kresbu, na výkrese se nekreslí. Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { blockDimValue, drawBlockDims } from './block-dims.ts';
import { composeSheet } from './compose.ts';
import type { BlockDim } from './types.ts';

const T = 'pokyn uživatele 2026-12-13 / kóty v razítku';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const [blockId] = run('titleBlock.create', { name: 'Razítko s kótami', width: 120, height: 30 }) as [
    string,
  ];
  const [lineId] = run('draft.create', {
    titleBlockId: blockId,
    shape: { kind: 'line', a: { x: 40, y: 0 }, b: { x: 40, y: 30 } },
  }) as [string];
  const [rectId] = run('draft.create', {
    titleBlockId: blockId,
    shape: {
      kind: 'polyline',
      path: {
        points: [
          { x: 5, y: 5 },
          { x: 25, y: 5 },
          { x: 25, y: 20 },
          { x: 5, y: 20 },
        ],
        bulges: [0, 0, 0, 0],
        closed: true,
      },
    },
  }) as [string];
  const m = () => h.editor.model;
  const block = () => m().titleBlocks[blockId]!;
  const dim = (id: string) => block().dims?.[id] as BlockDim;
  return { ...h, run, blockId, lineId, rectId, m, block, dim };
}

describe('kóty v razítku', () => {
  it(`${T}: kóta od levého okraje k čáře ukazuje 40 mm; změna na 55 posune svislou čáru`, () => {
    const s = setup();
    const [id] = s.run('titleBlock.addDim', {
      titleBlockId: s.blockId,
      orientation: 'horizontal',
      a: { kind: 'edge', side: 'left' },
      b: { kind: 'draft', draftId: s.lineId, vertex: 0 },
      offset: -5,
    }) as [string];
    expect(blockDimValue(s.m(), s.block(), s.dim(id))).toBeCloseTo(40);
    s.run('titleBlock.setDimValue', { titleBlockId: s.blockId, dimId: id, value: 55 });
    expect(s.m().drafts[s.lineId]?.shape).toMatchObject({ a: { x: 55, y: 0 }, b: { x: 55, y: 30 } });
    s.editor.undo();
    expect(s.m().drafts[s.lineId]?.shape).toMatchObject({ a: { x: 40 }, b: { x: 40 } });
  });

  it(`${T}: šířka obdélníku 20 → 30 roztáhne celou pravou hranu; výška čáry se protáhne`, () => {
    const s = setup();
    const [w] = s.run('titleBlock.addDim', {
      titleBlockId: s.blockId,
      orientation: 'horizontal',
      a: { kind: 'draft', draftId: s.rectId, vertex: 0 },
      b: { kind: 'draft', draftId: s.rectId, vertex: 1 },
      offset: 2,
    }) as [string];
    s.run('titleBlock.setDimValue', { titleBlockId: s.blockId, dimId: w!, value: 30 });
    const shape = s.m().drafts[s.rectId]?.shape;
    const xs = shape?.kind === 'polyline' ? shape.path.points.map((p) => p.x) : [];
    expect(xs).toEqual([5, 35, 35, 5]);
    const [h] = s.run('titleBlock.addDim', {
      titleBlockId: s.blockId,
      orientation: 'vertical',
      a: { kind: 'draft', draftId: s.lineId, vertex: 0 },
      b: { kind: 'draft', draftId: s.lineId, vertex: 1 },
      offset: 45,
    }) as [string];
    s.run('titleBlock.setDimValue', { titleBlockId: s.blockId, dimId: h!, value: 20 });
    expect(s.m().drafts[s.lineId]?.shape).toMatchObject({ a: { y: 0 }, b: { y: 20 } });
  });

  it(`${T}: kóta je jen v editoru – výkres ji nekreslí; smazání čáry smaže i její kótu`, () => {
    const s = setup();
    const storeyId = s.m().views[s.viewId]?.storeyId as string;
    const [sheetId] = s.run('sheet.place', { source: { kind: 'storey', id: storeyId } }) as [string];
    s.run('sheet.update', { sheetId, titleBlockId: s.blockId });
    const before = composeSheet(s.m(), sheetId)?.paper.primitives.length;
    s.run('titleBlock.addDim', {
      titleBlockId: s.blockId,
      orientation: 'horizontal',
      a: { kind: 'edge', side: 'left' },
      b: { kind: 'draft', draftId: s.lineId, vertex: 0 },
      offset: -5,
    });
    expect(drawBlockDims(s.m(), s.blockId).some((p) => p.kind === 'text' && p.text === '40')).toBe(true);
    expect(composeSheet(s.m(), sheetId)?.paper.primitives.length).toBe(before);
    s.run('selection.delete', { draftIds: [s.lineId] });
    expect(Object.keys(s.block().dims ?? {})).toEqual([]);
    expect(checkIntegrity(s.m()).filter((x) => x.part === 'titleBlocks')).toEqual([]);
  });

  it(`${T}: okraj k nesprávné ose a kóta mezi dvěma okraji se odmítnou; duplikát razítka kóty zkopíruje`, () => {
    const s = setup();
    const bad = s.editor.execute('titleBlock.addDim', {
      titleBlockId: s.blockId,
      orientation: 'horizontal',
      a: { kind: 'edge', side: 'top' },
      b: { kind: 'draft', draftId: s.lineId, vertex: 0 },
      offset: 0,
    });
    expect(bad.ok).toBe(false);
    const [edges] = s.run('titleBlock.addDim', {
      titleBlockId: s.blockId,
      orientation: 'vertical',
      a: { kind: 'edge', side: 'bottom' },
      b: { kind: 'edge', side: 'top' },
      offset: -3,
    }) as [string];
    expect(
      s.editor.execute('titleBlock.setDimValue', { titleBlockId: s.blockId, dimId: edges, value: 40 }).ok,
    ).toBe(false);
    const [copyId] = s.run('titleBlock.duplicate', { sourceId: s.blockId }) as [string];
    expect(Object.keys(s.m().titleBlocks[copyId]?.dims ?? {})).toHaveLength(1);
  });

  it(`${T} / kontrola: zamčenou čáru kóta neposune; nulová kóta se nevloží; oblouk se posune celý`, () => {
    const s = setup();
    const add = (a: unknown, b: unknown, orientation = 'horizontal') =>
      s.editor.execute('titleBlock.addDim', { titleBlockId: s.blockId, orientation, a, b, offset: -5 });
    const left = { kind: 'edge', side: 'left' };
    const [id] = s.run('titleBlock.addDim', {
      titleBlockId: s.blockId,
      orientation: 'horizontal',
      a: left,
      b: { kind: 'draft', draftId: s.lineId, vertex: 0 },
      offset: -5,
    }) as [string];
    s.run('draft.update', { draftIds: [s.lineId], locked: true });
    const r = s.editor.execute('titleBlock.setDimValue', { titleBlockId: s.blockId, dimId: id, value: 60 });
    expect(r.ok).toBe(false);
    expect(s.m().drafts[s.lineId]?.shape).toMatchObject({ a: { x: 40 } });
    // Body 0 a 3 obdélníku mají stejné x – kóta 0 mm nemá smysl.
    const zero = add(
      { kind: 'draft', draftId: s.rectId, vertex: 0 },
      { kind: 'draft', draftId: s.rectId, vertex: 3 },
    );
    expect(zero.ok).toBe(false);
    const [arcId] = s.run('draft.create', {
      titleBlockId: s.blockId,
      shape: { kind: 'arc', center: { x: 80, y: 10 }, radius: 5, start: 0, end: Math.PI },
    }) as [string];
    const [arcDim] = s.run('titleBlock.addDim', {
      titleBlockId: s.blockId,
      orientation: 'horizontal',
      a: left,
      b: { kind: 'draft', draftId: arcId, vertex: 2 },
      offset: -5,
    }) as [string];
    s.run('titleBlock.setDimValue', { titleBlockId: s.blockId, dimId: arcDim, value: 90 });
    expect(s.m().drafts[arcId]?.shape).toMatchObject({ center: { x: 90, y: 10 }, radius: 5, start: 0 });
  });
});
