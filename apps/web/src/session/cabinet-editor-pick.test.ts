// Výběr v editoru skříně (připomínka uživatele 2026-12-11 / 6): klik vybere kteroukoli část v kterémkoli
// pohledu, opakovaný klik prochází dílce pod kurzorem, Ctrl / Shift přidá nebo ubere část.
import { cabinetFrame, cabinetRails, editorSpaceRects, toPlan, viewMap, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickedBoardsOf, pickedSpacesOf, pickSpaces } from './cabinet-board.ts';
import { editorPick } from './cabinet-editor-pick.ts';
import { Session } from './session.ts';

const P = 'připomínka 6';

function setup() {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const r = s.run('cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1000,
    height: 2000,
    depth: 600,
  });
  const id = (r.ok ? r.created[0] : '') as Id;
  s.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
  s.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'door', shelves: 1 });
  pickSpaces(s, id, []);
  const rects = editorSpaceRects(s.model, s.model.cabinets[id]!);
  const mid = (i: number) => {
    const { a, b } = rects[i]!;
    return { x: (a.x + b.x) / 2, y: a.y + (b.y - a.y) * 0.3 };
  };
  return { s, id, mid };
}

describe('připomínka uživatele 2026-12-11 / 6 – výběr v editoru', () => {
  it(`${P}: na čele klik = přihrádka, další klik = dvířka, další = dílec za nimi, pak zase přihrádka`, () => {
    const { s, id, mid } = setup();
    const c = () => s.model.cabinets[id]!;
    const role = () => c().boards.find((b) => b.id === pickedBoardsOf(id)[0])?.role;
    editorPick(s, id, 'front', mid(0), false, 1);
    expect(pickedSpacesOf(id)).toEqual([[0]]);
    editorPick(s, id, 'front', mid(0), false, 1);
    expect(role()).toBe('door');
    editorPick(s, id, 'front', mid(0), false, 1);
    expect(role()).not.toBe('door');
    expect(pickedBoardsOf(id)).toHaveLength(1);
    for (let i = 0; i < 6 && pickedSpacesOf(id).length === 0; i++)
      editorPick(s, id, 'front', mid(0), false, 1);
    expect(pickedSpacesOf(id)).toEqual([[0]]);
  });

  it(`${P}: Ctrl+klik přidá a ubere přihrádku; u vybraných dílců přidá dílec`, () => {
    const { s, id, mid } = setup();
    editorPick(s, id, 'front', mid(0), false, 1);
    editorPick(s, id, 'front', mid(1), true, 1);
    expect(pickedSpacesOf(id)).toEqual([[0], [1]]);
    editorPick(s, id, 'front', mid(0), true, 1);
    expect(pickedSpacesOf(id)).toEqual([[1]]);
    editorPick(s, id, 'front', mid(0), false, 1);
    editorPick(s, id, 'front', mid(0), false, 1);
    editorPick(s, id, 'front', mid(1), true, 1);
    expect(pickedBoardsOf(id)).toHaveLength(2);
  });

  it(`${P}: v půdorysu klik vybere dílec (shora nejvyšší)`, () => {
    const { s, id } = setup();
    const c = s.model.cabinets[id]!;
    const p = toPlan(cabinetFrame(s.model, c), 5, 300);
    editorPick(s, id, 'plan', p, false, 1);
    const b = c.boards.find((x) => x.id === pickedBoardsOf(id)[0]);
    expect(b?.gen).toBe('side-l');
  });

  it('maketa-menu-nabytku 2: klik na šatní tyč ji v menu nábytku vybere hned, bez přepínače až po přihrádce', () => {
    const { s, id } = setup();
    s.run('cabinet.setRails', { cabinetId: id, path: [1], rails: [{ id: 't1', kind: 'fixed' }] });
    const c = s.model.cabinets[id]!;
    const rail = cabinetRails(c)[0]!;
    const { box } = rail;
    const at = viewMap(s.model, c, 'front').to({ x: box.x + box.dx / 3, y: box.z + box.dz / 2 });
    editorPick(s, id, 'front', at, false, 1, null, true);
    expect(pickedBoardsOf(id)).toEqual([rail.id]);
    editorPick(s, id, 'front', at, false, 1, null, true);
    expect(pickedBoardsOf(id)).not.toContain(rail.id);
    pickSpaces(s, id, []);
    editorPick(s, id, 'front', at, false, 1);
    expect(pickedBoardsOf(id)).toEqual([]);
    expect(pickedSpacesOf(id)).toEqual([[1]]);
  });
});
