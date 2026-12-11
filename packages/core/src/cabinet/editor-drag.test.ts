// Tah v editoru na čele (navrh-editor-skrine 2.4, Rozhodl Code 4, E3): příčka mění světlost s přichycením
// k polovině a po 10 mm, nastavitelná police po 32 mm od dna přihrádky.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { barSize, editorDragAt, shelfZ } from './editor-drag.ts';
import { boardBox } from './frame.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';
import { viewMap } from './user-dims.ts';

const P = 'navrh-editor-skrine 2.4 / E3 tah';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height: 2000,
    depth: 600,
  });
  const cid = id as string;
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols' });
  f.run('cabinet.setSpace', { cabinetId: cid, path: [1], shelves: 2 });
  return { f, id: cid, c: () => f.model.cabinets[cid] as Cabinet };
}

describe('E3 – tah s přichycením', () => {
  it(`${P}: příčka pod kurzorem; přichycení k polovině, jinak po 10 mm, Shift po 1 mm`, () => {
    const { f, c } = cab();
    const bar = laidSpaces(c()).bars[0]!;
    const mid = (bar.rect.x0 + bar.rect.x1) / 2;
    const t = editorDragAt(f.model, c(), viewMap(f.model, c(), 'front').to(vec(mid, 1000)), 3);
    expect(t).toEqual({ kind: 'bar', path: [], index: 0, dir: 'cols' });
    if (t?.kind !== 'bar') return;
    const half = (1000 - 3 * 18) / 2;
    expect(barSize(c(), t, mid + 4, false, 5)).toBe(half);
    expect(barSize(c(), t, mid + 103, false, 5)).toBe(Math.round((half + 103) / 10) * 10);
    expect(barSize(c(), t, mid + 103, true, 5)).toBe(half + 103);
  });

  it(`${P}: nastavitelná police po 32 mm od dna přihrádky; Shift po 1 mm; uvnitř přihrádky`, () => {
    const { f, c } = cab();
    const shelf = c().boards.find((b) => b.role === 'shelfAdjustable')!;
    const k = boardBox(shelf);
    const t = editorDragAt(f.model, c(), viewMap(f.model, c(), 'front').to(vec(k.x + 50, k.z + 5)), 3);
    expect(t).toEqual({ kind: 'shelf', boardId: shelf.id });
    const r = laidSpaces(c()).spaces[1]!.rect;
    expect(shelfZ(c(), shelf.id, r.z0 + 100, false)).toBe(r.z0 + 96);
    expect(shelfZ(c(), shelf.id, r.z0 + 100, true)).toBe(r.z0 + 100);
    expect(shelfZ(c(), shelf.id, r.z1 + 500, false)).toBe(r.z1 - k.dz);
  });
});
