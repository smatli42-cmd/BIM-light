// Tah příčky, pevné nebo nastavitelné police na čele editoru skříně (navrh-editor-skrine 2.4, E3): po
// posunu o 3 px se mění model živě příkazy (kóty se hned přepočítají), celý tah = jeden krok Zpět; bez
// posunu je to obyčejný klik (výběr). Shift = bez přichycení. Výpočty v jádře (editor-drag.ts).
import { barSize, editorDragAt, shelfZ, viewMap, type EditorDragTarget, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';

const START_PX = 3;

/** Běží tah (připomínka uživatele – police 3: během tahu se kóty neukazují, nepřekáží). */
let active = false;
export const boardDragOn = () => active;

function apply(s: Session, id: string, t: EditorDragTarget, w: Vec2, free: boolean, tol: number) {
  const c = s.model.cabinets?.[id];
  if (!c) return;
  const q = viewMap(s.model, c, 'front').from(w);
  if (t.kind === 'shelf') {
    const z = shelfZ(c, t.boardId, q.y, free);
    if (z !== null) s.run('cabinet.setBoard', { cabinetId: id, boardId: t.boardId, z });
    return;
  }
  const size = barSize(c, t, t.dir === 'cols' ? q.x : q.y, free, tol);
  if (size !== null) s.run('cabinet.setSpaceSize', { cabinetId: id, path: [...t.path, t.index], size });
}

/** Začne tah, když je pod kurzorem co táhnout; `click` = puštění bez posunu. Vrací, jestli převzal stisk. */
export function startBoardDrag(
  s: Session,
  id: string,
  v: Viewport,
  q: Vec2,
  at: (e: MouseEvent) => Vec2,
  click: () => void,
): boolean {
  const c = s.model.cabinets?.[id];
  const t = c && editorDragAt(s.model, c, v.toWorld(q), 5 / v.s);
  if (!t) return false;
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  const move = (e: MouseEvent) => {
    const p = at(e);
    if (!mark && Math.hypot(p.x - q.x, p.y - q.y) < START_PX) return;
    if (mark) s.editor.rollback(mark);
    else {
      mark = s.editor.mark();
      active = true;
    }
    apply(s, id, t, v.toWorld(p), e.shiftKey, 8 / v.s);
  };
  const up = () => {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', up);
    active = false;
    if (!mark) return click();
    s.editor.squash(mark, t.kind === 'shelf' ? 'Posunout polici' : 'Posunout příčku');
    s.changed();
  };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);
  return true;
}
