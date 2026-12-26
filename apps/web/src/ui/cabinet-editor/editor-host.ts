// Hostitel plochy editoru skříně pro společnou službu interakce (standard-rucni-kresleni 3, RK2): převede
// události plátna (myš, kolečko, prostřední tlačítko, klávesy) na souřadnice pohledu a předá je rozvodu
// editoru (editor-input.ts – tahy přes interaction/plane-drag.ts, klik, umisťování výřezu).
import type { Viewport } from '../../canvas/viewport.ts';
import { viewMap, type Vec2 } from '@bim-light/core';
import { listen, middlePan, runPlaneDrag, screenAt, wheelZoom } from '../../interaction/plane-surface.ts';
import type { Session } from '../../session/session.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import { down, hover, keyDown, type Ui } from './editor-input.ts';
import { placeHover } from '../../interaction/item-placer.ts';
import { setCursorAt } from './main-view.ts';

/** Poloha kurzoru v mm vlastní soustavy skříně pro spodní lištu okna (R7); null = mimo kresbu. */
function reportCursor(s: Session, id: string, kind: EditorViewKind, w: Vec2 | null) {
  const c = s.model.cabinets?.[id];
  setCursorAt(c && w ? viewMap(s.model, c, kind).from(w) : null);
  s.changed('cursor');
}

/** Posluchače plátna jednoho pohledu; vrací úklid. Velký pohled (main) má klik, tahy a kolečko. */
export function attachEditorInput(
  canvas: HTMLCanvasElement,
  s: Session,
  id: string,
  kind: EditorViewKind,
  main: boolean,
  v: Viewport,
  ui: Ui,
  schedule: () => void,
) {
  const at = (e: MouseEvent) => screenAt(canvas, e);
  const onDown = (e: MouseEvent) => {
    if (!main) return;
    // Tah čekající na číslo (myš puštěná při psaní) nový stisk zruší.
    ui.stopDrag?.();
    const q = at(e);
    const host = down(s, id, kind, v, q, e, ui);
    if (host) runPlaneDrag(canvas, v, host, q, ui, schedule);
  };
  const onMove = (e: MouseEvent) => {
    if (main) reportCursor(s, id, kind, v.toWorld(at(e)));
    if (main && hover(s, id, kind, v, at(e), ui, e.altKey, e.shiftKey)) schedule();
  };
  const onLeave = () => {
    if (main) reportCursor(s, id, kind, null);
    ui.place = null;
    ui.facePx = null;
    placeHover(s, id, null);
    schedule();
  };
  const onKey = (e: KeyboardEvent) => keyDown(s, id, e, ui);
  const offs = [
    listen(canvas, { mousedown: onDown, mousemove: onMove, mouseleave: onLeave, keydown: onKey }),
    middlePan(canvas, v, schedule),
    ...(main ? [wheelZoom(canvas, v, schedule)] : []),
  ];
  return () => {
    ui.stopDrag?.();
    offs.forEach((f) => f());
  };
}
