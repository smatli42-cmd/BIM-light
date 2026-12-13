// Zeslabení a posun desky korpusu (připomínka uživatele 2026-12-13, police bez zad): zeslabení jde dovnitř,
// vnější rozměr korpusu se nemění (truhlářský standard); desku korpusu jde v pohledu na čelo táhnout
// a přichytí se k lícům ostatních desek (líc v rovině s boky).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardDragPos, editorDragAt } from './editor-drag.ts';
import { boardBox, cabinetBox } from './frame.ts';
import type { Cabinet } from './types.ts';
import { viewMap } from './user-dims.ts';

const P = 'připomínka uživatele 2026-12-13 / police bez zad';

function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 300, depth: 300, doors: 0, plinth: 0, shelves: 0 },
  });
  const cid = id as string;
  f.run('cabinet.setCorpus', { cabinetId: cid, back: false });
  const c = () => f.model.cabinets[cid] as Cabinet;
  const gen = (g: string) => c().boards.find((b) => b.gen === g)!;
  return { f, cid, c, gen };
}

describe(P, () => {
  it(`${P} 1: zeslabený strop a pravý bok drží vnější líc, dno a levý bok také (vnější rozměr stejný)`, () => {
    const { f, cid, c, gen } = scene();
    for (const g of ['top', 'side-r', 'bottom', 'side-l'])
      f.run('cabinet.setBoard', { cabinetId: cid, boardId: gen(g).id, thickness: 10 });
    const top = boardBox(gen('top'));
    const right = boardBox(gen('side-r'));
    expect(top.z + top.dz).toBe(300);
    expect(right.x + right.dx).toBe(1000);
    expect([boardBox(gen('bottom')).z, boardBox(gen('side-l')).x]).toEqual([0, 0]);
    const k = cabinetBox(c());
    expect([k.dx, k.dz]).toEqual([1000, 300]);
  });

  it(`${P} 2: desku korpusu jde táhnout na čele; přichytí se k líci boků, Shift po 1 mm`, () => {
    const { f, cid, c, gen } = scene();
    f.run('cabinet.setBoard', { cabinetId: cid, boardId: gen('top').id, thickness: 10, z: 270 });
    const k = boardBox(gen('top'));
    const map = viewMap(f.model, c(), 'front');
    const t = editorDragAt(f.model, c(), map.to(vec(500, k.z + 5)), 3);
    expect(t).toEqual({ kind: 'board', boardId: gen('top').id, axis: 'z' });
    if (t?.kind !== 'board') return;
    // Tah o 17 mm nahoru: horní líc 297 je 3 mm od líce boků (300) → přichytí se.
    expect(boardDragPos(c(), t, 17, false, 5)).toBe(290);
    expect(boardDragPos(c(), t, 17, true, 5)).toBe(287);
    expect(boardDragPos(c(), t, 7, false, 5)).toBe(277);
  });
});
