// Mezipaměť náhledů v editoru (revize 51-1, 52-4, 53-2): stejný příkaz se stejnými parametry nad stejným
// modelem se nepočítá znovu; po změně modelu (příkaz, Zpět, Znovu) musí náhled vycházet z nového modelu.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { allWalls, findWall } from '../wall/queries.ts';
import { PREVIEW_MEMO_LIMIT } from './editor.ts';

const SLOW = { timeout: 60_000 };
const runs = (since: ReturnType<typeof workCounts>) => workSince(since).preview;

describe('revize 51-1: náhled příkazu z mezipaměti editoru', SLOW, () => {
  it('revize 51-1 / c: stejné parametry nad stejným modelem = jeden běh a tentýž zkušební model', () => {
    const h = houseEditor();
    const before = workCounts();
    const params = { wallIds: [h.wallId] };
    const first = h.editor.preview('selection.delete', params);
    expect(first && findWall(first, h.wallId)).toBeUndefined();
    for (let i = 0; i < 20; i++)
      expect(h.editor.preview('selection.delete', { wallIds: [h.wallId] })).toBe(first);
    expect(runs(before)).toBe(1);
    // Náhled nic neuložil.
    expect(findWall(h.editor.model, h.wallId)).toBeDefined();
    expect(h.editor.canUndo).toBe(false);
  });

  it('revize 51-1 / a: po příkazu, Zpět a Znovu vychází náhled z aktuálního modelu', () => {
    const h = houseEditor();
    const other = allWalls(h.editor.model).find((w) => w.id !== h.wallId)!.id;
    const params = { wallIds: [h.wallId] };
    const p0 = h.editor.preview('selection.delete', params);
    expect(p0 && findWall(p0, other)).toBeDefined();
    h.run('selection.delete', { wallIds: [other] });
    const p1 = h.editor.preview('selection.delete', params);
    expect(p1).not.toBe(p0);
    expect(p1 && findWall(p1, other)).toBeUndefined();
    expect(p1 && findWall(p1, h.wallId)).toBeUndefined();
    h.editor.undo();
    const p2 = h.editor.preview('selection.delete', params);
    expect(p2 && findWall(p2, other)).toBeDefined();
    h.editor.redo();
    const p3 = h.editor.preview('selection.delete', params);
    expect(p3 && findWall(p3, other)).toBeUndefined();
  });

  it('revize 51-1 / b: jiné parametry, jiný příkaz a jiná varianta se počítají zvlášť', () => {
    const h = houseEditor();
    const other = allWalls(h.editor.model).find((w) => w.id !== h.wallId)!.id;
    const before = workCounts();
    const a = h.editor.preview('selection.delete', { wallIds: [h.wallId] });
    const b = h.editor.preview('selection.delete', { wallIds: [other] });
    expect(b).not.toBe(a);
    expect(b && findWall(b, h.wallId)).toBeDefined();
    const c = h.editor.preview('selection.move', { wallIds: [h.wallId], vector: { x: 0, y: 500, z: 0 } });
    expect(c && findWall(c, h.wallId)?.path).not.toEqual(findWall(h.editor.model, h.wallId)?.path);
    expect(runs(before)).toBe(3);
    h.editor.variant = { kind: 'variant', variantId: 'x' } as unknown as typeof h.editor.variant;
    h.editor.preview('selection.delete', { wallIds: [h.wallId] });
    expect(runs(before)).toBe(4);
  });

  it('revize 51-1: neplatné parametry se nepočítají, odmítnutý příkaz se pamatuje jako „nejde“', () => {
    const h = houseEditor();
    const before = workCounts();
    expect(h.editor.preview('neznamy.prikaz', {})).toBeNull();
    expect(h.editor.preview('selection.move', { vector: 'x' })).toBeNull();
    expect(runs(before)).toBe(0);
    const bad = { wallId: 'neexistuje', end: 'start', point: { x: 0, y: 0 } };
    expect(h.editor.preview('wall.moveEndpoint', bad)).toBeNull();
    expect(h.editor.preview('wall.moveEndpoint', bad)).toBeNull();
    expect(runs(before)).toBe(1);
  });

  it('revize 51-1 / e: drží se jen několik posledních náhledů', () => {
    const h = houseEditor();
    const move = (y: number) =>
      h.editor.preview('selection.move', { wallIds: [h.wallId], vector: { x: 0, y, z: 0 } });
    const first = move(1);
    const before = workCounts();
    for (let y = 2; y <= PREVIEW_MEMO_LIMIT + 1; y++) move(y);
    expect(runs(before)).toBe(PREVIEW_MEMO_LIMIT);
    // Poslední náhledy jsou hotové, nejstarší vypadl a počítá se znovu (jiný objekt, stejný obsah).
    move(PREVIEW_MEMO_LIMIT + 1);
    expect(runs(before)).toBe(PREVIEW_MEMO_LIMIT);
    const again = move(1);
    expect(runs(before)).toBe(PREVIEW_MEMO_LIMIT + 1);
    expect(again).not.toBe(first);
    expect(again && findWall(again, h.wallId)?.path).toEqual(first && findWall(first, h.wallId)?.path);
  });
});
