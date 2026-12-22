// Šatní tyč jde vybrat a smazat (připomínka uživatele 2026-12-11 / 10): klik v čele, řezu i půdorysu ji
// vybere (je mezi částmi pod kurzorem), Delete ji odebere a Ctrl+Z vrátí.
import { cabinetFrame, cabinetRails, editorBoardRects, toPlan, type Id } from '@bim-light/core';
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
