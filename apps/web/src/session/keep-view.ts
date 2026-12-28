// Otevřený pohled a přiblížení při načtení nové verze téhož souboru: nové sezení převezme okna starého. Pohled, který
// v nové verzi není, nahradí první půdorys; editory (skříň, sestava, šablona) se zavřou.
import { Viewport } from '../canvas/viewport.ts';
import { active3d, focus3D, view3d } from '../view3d/state.ts';
import type { WindowState } from './screen.ts';
import type { Session } from './session.ts';
import { tabExists } from './tabs.ts';
import { copyStack, fallbackView } from './windows.ts';

const EDITORS = new Set(['cabinet', 'assembly', 'itemTemplate']);
const kept = new WeakSet<Session>();

/** Sezení převzalo přiblížení, po otevření se nepřibližuje na celý výkres. */
export const viewKept = (s: Session) => kept.has(s);

function windowFor(to: Session, w: WindowState): WindowState {
  const next: WindowState = {
    ...w,
    viewport: Object.assign(new Viewport(), w.viewport),
    cabinetEditorId: null,
    assemblyEditorId: null,
    templateEditorId: null,
    tabs: (w.tabs ?? []).filter((t) => !EDITORS.has(t.kind) && tabExists(to, t)),
  };
  if (!to.model.views[w.viewId]) next.viewId = fallbackView(to, next);
  return next;
}

export function keepView(from: Session, to: Session) {
  to.windows.splice(0, to.windows.length, ...from.windows.map((w) => windowFor(to, w)));
  to.active = from.active;
  kept.add(to);
  const [a, b] = [view3d(from), view3d(to)];
  b.open = a.open;
  if (a.open) {
    b.solo = a.solo;
    b.tabs = a.tabs.filter((t) => !EDITORS.has(t.kind) && tabExists(to, t));
    b.viewId = a.viewId;
    if (active3d(to).id === active3d(from).id) b.start = a.camera?.() ?? null;
    b.projection = b.start?.projection ?? null;
    if (a.focused) focus3D(to);
  }
  copyStack(from, to);
  to.changed();
}
