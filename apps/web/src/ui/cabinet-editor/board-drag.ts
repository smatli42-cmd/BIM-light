// Tah příčky, police nebo desky korpusu na čele editoru skříně (navrh-editor-skrine 2.4, E3) přes společnou
// službu tahu (standard-rucni-kresleni RK2): model se mění živě příkazy (kóty se hned přepočítají), celý tah
// = jeden krok Zpět; bez posunu je to klik (výběr). Alt = bez přichycení, číslo = posun o přesnou délku.
// Výpočty v jádře (editor-drag.ts, editor-drag-step.ts).
import { editorDragAt, editorDragStep, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { PlaneDragHost } from '../../interaction/plane-drag.ts';
import type { Session } from '../../session/session.ts';

const LABEL = { shelf: 'Posunout polici', bar: 'Posunout příčku', board: 'Posunout desku' } as const;

/** Běží tah (připomínka uživatele – police 3: během tahu se kóty neukazují, nepřekáží). */
let active = false;
export const boardDragOn = () => active;

/** Hostitel tahu dílce pod kurzorem (null = nic k tažení). */
export function boardDragHost(
  s: Session,
  id: string,
  v: Viewport,
  q: Vec2,
  click: () => void,
): PlaneDragHost | null {
  const c = s.model.cabinets?.[id];
  const t = c && editorDragAt(s.model, c, v.toWorld(q), 5 / v.s);
  if (!t) return null;
  const w0 = v.toWorld(q);
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  const axis =
    t.kind === 'bar' ? (t.dir === 'cols' ? 'x' : 'y') : t.kind === 'shelf' || t.axis === 'z' ? 'y' : 'x';
  return {
    axis,
    begin: () => void (mark = s.editor.mark()),
    rollback: () => {
      active = false;
      if (mark) s.editor.rollback(mark);
    },
    apply(d, free) {
      const cc = s.model.cabinets?.[id];
      if (!cc) return null;
      active = true;
      const st = editorDragStep(s.model, cc, t, w0, { x: w0.x + d.x, y: w0.y + d.y }, free, 8 / v.s);
      if (st.command) s.run(st.command.name, st.command.params);
      return { at: st.at, label: st.label, guides: st.guides };
    },
    cancel: () => s.changed(),
    commit: () => {
      active = false;
      if (mark) s.editor.squash(mark, LABEL[t.kind]);
      s.changed();
    },
    click,
  };
}
