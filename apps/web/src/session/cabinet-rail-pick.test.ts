// Šatní tyč jde vybrat a smazat (připomínka uživatele 2026-12-11 / 10): klik v čele, řezu i půdorysu ji
// vybere (je mezi částmi pod kurzorem), Delete ji odebere a Ctrl+Z vrátí.
import { cabinetFrame, cabinetRails, editorBoardRects, isFront, toPlan, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { remove } from '../ui/cabinet-editor/editor-actions.ts';
import { pickBoard, pickedBoardsOf, prunePicks } from './cabinet-board.ts';
import { editorPick } from './cabinet-editor-pick.ts';
import { Session } from './session.ts';

const P = 'připomínka uživatele (skříně 2026-12-11 / 10)';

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
  s.run('cabinet.setSpace', { cabinetId: id, path: [], rail: true });
  const c = () => s.model.cabinets[id]!;
  const box = cabinetRails(c())[0]!.box;
  return { s, id, c, box };
}

/** Klikej na totéž místo, dokud není vybraná tyč (nejvýš 6×). */
function clickUntilRail(s: Session, id: Id, view: 'front' | 'section' | 'plan', w: { x: number; y: number }) {
  pickBoard(s, id, null);
  for (let i = 0; i < 6; i++) {
    editorPick(s, id, view, w, false, 2);
    if (pickedBoardsOf(id)[0]?.startsWith('rail:')) return true;
  }
  return false;
}

describe('šatní tyč – výběr a smazání', () => {
  it(`${P}: tyč jde vybrat klikem v čele, v řezu i v půdorysu`, () => {
    const { s, id, c, box } = setup();
    for (const view of ['front', 'section'] as const) {
      const rid = cabinetRails(c())[0]!.id;
      const ring = editorBoardRects(s.model, c(), view).find((r) => r.boardId === rid)!.ring;
      const mid = { x: (ring[0]!.x + ring[2]!.x) / 2, y: (ring[0]!.y + ring[2]!.y) / 2 };
      expect(clickUntilRail(s, id, view, mid)).toBe(true);
    }
    const plan = toPlan(cabinetFrame(s.model, c()), box.x + 200, box.y + box.dy / 2);
    expect(clickUntilRail(s, id, 'plan', plan)).toBe(true);
  });

  it(`${P}: Delete vybranou tyč odebere, Ctrl+Z ji vrátí`, () => {
    const { s, id, c } = setup();
    const rid = cabinetRails(c())[0]!.id;
    const ring = editorBoardRects(s.model, c(), 'front').find((r) => r.boardId === rid)!.ring;
    clickUntilRail(s, id, 'front', { x: (ring[0]!.x + ring[2]!.x) / 2, y: (ring[0]!.y + ring[2]!.y) / 2 });
    // Okno editoru po každém překreslení prořeže výběr – vybraná tyč v něm musí zůstat (kontrola rozdílu).
    prunePicks(s.model, c());
    expect(pickedBoardsOf(id)).toEqual([rid]);
    remove(s, c());
    expect(cabinetRails(c())).toHaveLength(0);
    s.undo();
    expect(cabinetRails(c())).toHaveLength(1);
  });
});

describe('pohled bez dvířek vybírá, co kreslí', () => {
  it('průchod nábytkem 1: klik na tyč a příčku za posuvnými dveřmi vybere je, ne skryté křídlo', () => {
    const { s, id, c } = setup();
    s.run('cabinet.setSliding', { cabinetId: id, sliding: { leaves: 2 } });
    s.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: 2 });
    const at = (bid: string) => {
      const ring = editorBoardRects(s.model, c(), 'front').find((r) => r.boardId === bid)!.ring;
      return { x: (ring[0]!.x + ring[2]!.x) / 2, y: (ring[0]!.y + ring[2]!.y) / 2 };
    };
    const door = c().boards.find(isFront)!.id;
    const wall = c().boards.find((b) => /příčka|mezistěna/i.test(b.name))!.id;
    const rail = cabinetRails(c())[0]!.id;
    const click = (w: { x: number; y: number }, bare: boolean) => {
      pickBoard(s, id, null);
      editorPick(s, id, 'front', w, false, 2, null, bare);
      return pickedBoardsOf(id)[0];
    };
    expect(door).toBeTruthy();
    for (const part of [rail, wall]) expect(click(at(part), true)).toBe(part);
    // Se zavřenými dveřmi platí dál, co je vidět: dveře.
    expect(
      c()
        .boards.filter(isFront)
        .map((b) => b.id),
    ).toContain(click(at(wall), false));
  });
});
